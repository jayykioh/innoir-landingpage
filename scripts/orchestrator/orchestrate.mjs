#!/usr/bin/env node
// Multi-agent orchestrator. Claude (the lead) runs this to hand work to Codex (`codex exec`) and
// Antigravity (`agy -p`), collect results, cross-review, fix (max N rounds) and run checks.
// Every agent writes only in its own git worktree on an orch/* branch; nothing is pushed or deleted.
// Usage: node scripts/orchestrator/orchestrate.mjs <command> ...   (see README.md next to this file)

import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const config = JSON.parse(fs.readFileSync(path.join(HERE, "config.json"), "utf8"));
const WIN = process.platform === "win32";

// ---------- helpers ----------

function git(args, cwd = ROOT(), allowFail = false) {
    const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (result.status !== 0 && !allowFail) throw new Error(`git ${args.join(" ")} failed:\n${result.stderr}`);
    return (result.stdout ?? "").trim();
}

// Main checkout, also when called from inside a worktree.
function ROOT() {
    const common = spawnSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { encoding: "utf8" }).stdout.trim();
    return path.dirname(common);
}

function run(cmd, args, { cwd, input, timeoutMs, shell = false } = {}) {
    return new Promise(resolve => {
        const child = spawn(cmd, args, { cwd, shell, windowsHide: true });
        let stdout = "";
        let stderr = "";
        const timer = timeoutMs ? setTimeout(() => child.kill(), timeoutMs) : null;
        child.stdout.on("data", chunk => (stdout += chunk));
        child.stderr.on("data", chunk => (stderr += chunk));
        child.on("error", error => (stderr += String(error)));
        child.on("close", code => {
            if (timer) clearTimeout(timer);
            resolve({ code: code ?? -1, stdout, stderr });
        });
        if (input !== undefined) child.stdin.end(input);
        else child.stdin.end();
    });
}

function codexEntry() {
    if (!WIN) return null;
    const root = spawnSync("npm", ["root", "-g"], { encoding: "utf8", shell: true }).stdout.trim();
    const entry = path.join(root, "@openai", "codex", "bin", "codex.js");
    return fs.existsSync(entry) ? entry : null;
}

function runsDir(task) {
    const dir = path.join(ROOT(), config.runsDir, task);
    fs.mkdirSync(dir, { recursive: true });
    return dir;
}

function flag(args, name, fallback = undefined) {
    const at = args.indexOf(`--${name}`);
    if (at < 0) return fallback;
    const value = args[at + 1];
    return value === undefined || value.startsWith("--") ? true : value;
}

const rules = () => config.rules.map(rule => `- ${rule}`).join("\n");
const stamp = () => new Date().toISOString().replace(/[:.]/g, "-");
const log = message => console.log(`[orchestrator] ${message}`);

// ---------- agents ----------

// mode: "read" (no file changes allowed) or "write" (edits inside cwd only)
async function ask(agent, { cwd, prompt, mode, task, tag }) {
    const dir = runsDir(task);
    const out = path.join(dir, `${tag}-${agent}.md`);
    const readOnly =
        "- READ-ONLY task: do not modify any file.\n" +
        (agent === "agy" ? "- Terminal commands are not available to you here (headless mode denies them): use file-reading tools only.\n" : "");
    const full = `Team rules:\n${rules()}\n${mode === "read" ? readOnly : ""}\nTask:\n${prompt}`;
    fs.writeFileSync(path.join(dir, `${tag}-${agent}.prompt.md`), full);
    const timeoutMs = config.agentTimeoutMinutes * 60_000;
    const model = config.agents[agent]?.model;
    let result;

    if (agent === "codex") {
        const entry = codexEntry();
        const args = ["exec", "-C", cwd, "-s", mode === "write" ? "workspace-write" : "read-only", "--skip-git-repo-check", "--color", "never", "-o", out];
        if (model) args.push("-m", model);
        args.push("-");
        result = entry ? await run(process.execPath, [entry, ...args], { cwd, input: full, timeoutMs }) : await run("codex", args, { cwd, input: full, timeoutMs });
    } else if (agent === "agy") {
        // No --disable-slash-commands: it silently turns --mode plan (read-only) off.
        const args = ["-p", full, "--mode", mode === "write" ? "accept-edits" : "plan", "--print-timeout", `${config.agentTimeoutMinutes}m`];
        if (mode === "read") args.push("--sandbox");
        if (model) args.push("--model", model);
        result = await run("agy", args, { cwd, timeoutMs: timeoutMs + 60_000 });
        fs.writeFileSync(out, result.stdout);
    } else throw new Error(`Unknown agent ${agent}`);

    fs.writeFileSync(path.join(dir, `${tag}-${agent}.log`), `exit ${result.code}\n--- stdout\n${result.stdout}\n--- stderr\n${result.stderr}`);
    const text = fs.existsSync(out) ? fs.readFileSync(out, "utf8").trim() : "";
    log(`${agent} ${tag}: exit ${result.code}, ${text.length} chars -> ${path.relative(ROOT(), out)}`);
    return { ok: result.code === 0 && text.length > 0, text, code: result.code };
}

// ---------- git plumbing ----------

// Commit of the current working tree (tracked + untracked, .gitignore respected) without touching
// the working tree, the real index, HEAD or the stash.
function snapshot(name) {
    const root = ROOT();
    const tmp = path.join(os.tmpdir(), `orch-index-${process.pid}`);
    fs.copyFileSync(path.join(git(["rev-parse", "--absolute-git-dir"], root), "index"), tmp);
    const env = { ...process.env, GIT_INDEX_FILE: tmp };
    const opts = { cwd: root, encoding: "utf8", env };
    spawnSync("git", ["add", "-A"], opts);
    const tree = spawnSync("git", ["write-tree"], opts).stdout.trim();
    fs.rmSync(tmp, { force: true });
    const sha = git(["commit-tree", tree, "-p", "HEAD", "-m", `orchestrator snapshot ${name}`], root);
    git(["branch", "-f", `orch/base-${name}`, sha], root);
    return `orch/base-${name}`;
}

function worktree(task, agent, base) {
    const root = ROOT();
    const dir = path.join(root, config.worktreeDir, `orch-${task}-${agent}`);
    const branch = `orch/${task}/${agent}`;
    if (!fs.existsSync(dir)) git(["worktree", "add", "-b", branch, dir, base], root);
    return { dir, branch };
}

function commitAll(cwd, message) {
    git(["add", "-A"], cwd);
    git(["-c", "user.name=orchestrator", "-c", "user.email=orchestrator@local", "commit", "--allow-empty", "-q", "-m", message], cwd);
}

// ---------- checks ----------

async function checks(cwd, base) {
    const changed = git(["diff", "--name-only", "--diff-filter=AM", base, "HEAD"], cwd)
        .split("\n")
        .filter(file => /\.(m?[jt]sx?)$/.test(file));
    const results = [];
    const [tc, ...tcArgs] = config.checks.typecheck;
    results.push({ name: "typecheck", ...(await run(tc, tcArgs, { cwd, shell: WIN, timeoutMs: 600_000 })) });
    if (changed.length) {
        const [lint, ...lintArgs] = config.checks.lint;
        results.push({ name: "lint", ...(await run(lint, [...lintArgs, ...changed], { cwd, shell: WIN, timeoutMs: 600_000 })) });
    }
    const ok = results.every(result => result.code === 0);
    const report = results.map(r => `## ${r.name}: ${r.code === 0 ? "PASS" : "FAIL"}\n${(r.stdout + r.stderr).trim().slice(0, 6000)}`).join("\n\n");
    return { ok, report };
}

// ---------- pipeline ----------

const REVIEW_PROMPT = (brief, diff, tests) => `You are reviewing a teammate's change for this task:
${brief}

Automated checks:
${tests}

Diff (base..HEAD, may be truncated):
\`\`\`diff
${diff.slice(0, 24000)}
\`\`\`

Read the changed files in the current directory if you need context. Look for real bugs, regressions,
performance problems and places where the result misses the task. Ignore style nits.
List each issue with file, line and the concrete fix. End with exactly one line:
VERDICT: APPROVE   or   VERDICT: CHANGES`;

const FIX_PROMPT = (brief, reviews, tests, round) => `Fix round ${round} for this task:
${brief}

Automated checks:
${tests}

Reviewer feedback:
${reviews}

Fix every valid issue (you may reject an issue you can show is wrong: say why). Keep the rest of the change.`;

async function pipeline(file) {
    const spec = JSON.parse(fs.readFileSync(file, "utf8"));
    const { id, implementer, reviewers } = spec;
    const brief = spec.promptFile ? fs.readFileSync(path.resolve(path.dirname(file), spec.promptFile), "utf8") : spec.prompt;
    const base = spec.base ?? snapshot(`${id}-${stamp()}`);
    const { dir, branch } = worktree(id, implementer, base);
    const summary = [`# Task ${id}`, `implementer: ${implementer}, reviewers: ${reviewers.join(", ")}`, `base: ${base}, branch: ${branch}`, `worktree: ${dir}`];
    log(`worktree ${dir} on ${branch} from ${base}`);

    // Resume: a branch that already has its implement commit skips straight to checks and review.
    let result = { ok: true };
    if (git(["rev-list", "--count", `${base}..HEAD`], dir) === "0") {
        result = await ask(implementer, { cwd: dir, prompt: brief, mode: "write", task: id, tag: "r0-implement" });
        commitAll(dir, `${id}: implement (${implementer})`);
    } else log(`resuming ${branch}: implement commit found, skipping to review`);

    for (let round = 0; ; round++) {
        const tests = await checks(dir, base);
        fs.writeFileSync(path.join(runsDir(id), `r${round}-checks.md`), tests.report);
        const diff = git(["diff", base, "HEAD"], dir);
        const review = async reviewer => {
            const prompt = REVIEW_PROMPT(brief, diff, tests.report);
            const first = await ask(reviewer, { cwd: dir, prompt, mode: "read", task: id, tag: `r${round}-review` });
            return first.ok ? first : ask(reviewer, { cwd: dir, prompt, mode: "read", task: id, tag: `r${round}-review-retry` });
        };
        const reviews = await Promise.all(reviewers.map(review));
        // agy's plan mode is read-only by instruction, not by sandbox: catch a reviewer that wrote anyway.
        const touched = git(["status", "--porcelain"], dir);
        if (touched) {
            summary.push(`\nRESULT: a reviewer modified files during a read-only review, stopped. Lead inspects:\n${touched}`);
            break;
        }
        const answered = reviews.map(r => r.ok && /VERDICT:/i.test(r.text));
        const verdicts = reviews.map(r => /VERDICT:\s*APPROVE/i.test(r.text) && !/VERDICT:\s*CHANGES/i.test(r.text));
        summary.push(`\n## Round ${round}`, `implementer ok: ${result.ok}`, `checks: ${tests.ok ? "PASS" : "FAIL"}`, ...reviewers.map((r, i) => `${r}: ${answered[i] ? (verdicts[i] ? "APPROVE" : "CHANGES") : "NO ANSWER"}`));
        log(`round ${round}: checks ${tests.ok ? "pass" : "fail"}, verdicts ${reviewers.map((r, i) => `${r}=${answered[i] ? verdicts[i] : "none"}`).join(",")}`);

        // A silent reviewer is not a rejection; with no review at all the lead must decide.
        if (!answered.some(Boolean) && tests.ok) {
            summary.push("\nRESULT: checks pass but no reviewer answered. Lead reviews.");
            break;
        }
        if (tests.ok && verdicts.every((approve, i) => approve || !answered[i])) {
            summary.push("\nRESULT: approved. Lead reviews, then: orchestrate.mjs apply " + id + " " + implementer);
            break;
        }
        if (round >= config.maxFixRounds) {
            summary.push(`\nRESULT: not approved after ${config.maxFixRounds} fix rounds. Lead decides.`);
            break;
        }
        const feedback = reviewers.filter((_, i) => answered[i]).map(r => `### ${r}\n${reviews[reviewers.indexOf(r)].text}`).join("\n\n") || "(no reviewer feedback: fix the failing checks)";
        result = await ask(implementer, { cwd: dir, prompt: FIX_PROMPT(brief, feedback, tests.report, round + 1), mode: "write", task: id, tag: `r${round + 1}-fix` });
        commitAll(dir, `${id}: fix round ${round + 1} (${implementer})`);
    }

    const report = path.join(runsDir(id), "report.md");
    fs.writeFileSync(report, summary.join("\n") + "\n");
    log(`report: ${path.relative(ROOT(), report)}`);
}

// Bring a task branch into the main working tree as uncommitted changes. Refuses if it would not apply cleanly.
function apply(task, agent) {
    const root = ROOT();
    const branch = `orch/${task}/${agent}`;
    // The task's own commits sit on top of its snapshot: diff from the parent of the first task commit.
    const snapshotBase = git(["rev-parse", `${firstTaskCommit(branch, root)}^`], root);
    const patch = git(["diff", "--binary", snapshotBase, branch], root);
    if (!patch) return log(`nothing to apply from ${branch}`);
    const file = path.join(runsDir(task), `apply-${agent}.patch`);
    fs.writeFileSync(file, patch + "\n");
    const check = spawnSync("git", ["apply", "--check", file], { cwd: root, encoding: "utf8" });
    if (check.status !== 0) throw new Error(`Patch does not apply cleanly, nothing changed:\n${check.stderr}\npatch: ${file}`);
    git(["apply", file], root);
    log(`applied ${branch} to the working tree (uncommitted). Patch kept at ${path.relative(root, file)}`);
}

function firstTaskCommit(branch, root) {
    const commits = git(["log", "--format=%H %s", "--reverse", branch], root).split("\n");
    const own = commits.find(line => / (implement|fix round \d+) \(/.test(line));
    if (!own) throw new Error(`No task commits on ${branch}`);
    return own.split(" ")[0];
}

// ---------- commands ----------

async function check() {
    const entry = codexEntry();
    const codexVersion = entry ? await run(process.execPath, [entry, "--version"]) : await run("codex", ["--version"], { shell: WIN });
    const codexLogin = entry ? await run(process.execPath, [entry, "login", "status"]) : await run("codex", ["login", "status"], { shell: WIN });
    const agyVersion = await run("agy", ["--version"]);
    const agyUsage = await run("agy", ["usage"]);
    const rows = [
        ["codex", codexVersion.stdout.trim() || codexVersion.stderr.trim(), (codexLogin.stdout + codexLogin.stderr).trim()],
        ["agy", agyVersion.stdout.trim(), agyUsage.code === 0 ? "logged in (usage readable)" : (agyUsage.stdout + agyUsage.stderr).trim()],
        ["git", git(["--version"]), `root ${ROOT()}`],
    ];
    rows.forEach(([name, version, status]) => console.log(`${name.padEnd(6)} ${version.padEnd(24)} ${status.split("\n")[0]}`));
    const ok = codexLogin.code === 0 && agyUsage.code === 0;
    if (!ok) process.exitCode = 1;
}

async function consult(args) {
    const agents = String(flag(args, "agents", "codex,agy")).split(",");
    const task = flag(args, "task", `consult-${stamp()}`);
    const cwd = path.resolve(String(flag(args, "cwd", ROOT())));
    const promptFile = flag(args, "prompt-file");
    const prompt = promptFile ? fs.readFileSync(promptFile, "utf8") : String(flag(args, "prompt"));
    const answers = await Promise.all(agents.map(agent => ask(agent, { cwd, prompt, mode: "read", task, tag: String(flag(args, "tag", "consult")) })));
    const status = git(["status", "--porcelain"], cwd);
    fs.writeFileSync(path.join(runsDir(task), "status-after.txt"), status);
    agents.forEach((agent, i) => console.log(`\n===== ${agent} (${answers[i].ok ? "ok" : "FAILED"}) =====\n${answers[i].text.slice(0, 4000)}`));
}

const [command, ...args] = process.argv.slice(2);
const commands = {
    check,
    consult: () => consult(args),
    snapshot: () => console.log(snapshot(args[0] ?? stamp())),
    worktree: () => console.log(worktree(args[0], args[1], args[2] ?? "HEAD").dir),
    ask: async () => {
        const [agent] = args;
        const task = String(flag(args, "task", `ask-${stamp()}`));
        const promptFile = flag(args, "prompt-file");
        const prompt = promptFile ? fs.readFileSync(promptFile, "utf8") : String(flag(args, "prompt"));
        const answer = await ask(agent, { cwd: path.resolve(String(flag(args, "cwd", ROOT()))), prompt, mode: flag(args, "write") ? "write" : "read", task, tag: String(flag(args, "tag", "ask")) });
        console.log(answer.text);
    },
    test: async () => {
        const result = await checks(path.resolve(String(flag(args, "cwd", ROOT()))), String(flag(args, "base", "HEAD")));
        console.log(result.report);
        if (!result.ok) process.exitCode = 1;
    },
    pipeline: () => pipeline(args[0]),
    apply: () => apply(args[0], args[1]),
};

if (!commands[command]) {
    console.log("commands: check | consult --agents codex,agy --prompt-file f [--cwd d] [--task t] | snapshot [name] | worktree <task> <agent> [base] | ask <agent> --prompt-file f [--cwd d] [--write] | test --cwd d --base ref | pipeline <task.json> | apply <task> <agent>");
    process.exitCode = command ? 1 : 0;
} else await commands[command]();
