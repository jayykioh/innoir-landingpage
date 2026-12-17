# Multi-agent orchestrator

Claude is the lead. It runs this script to hand work to **Codex** (`codex exec`) and **Antigravity** (`agy -p`),
then reviews and decides. Settings: `config.json` (fix-round limit, timeouts, checks, team rules).

```bash
node scripts/orchestrator/orchestrate.mjs check                      # CLIs installed + logged in
node scripts/orchestrator/orchestrate.mjs consult --agents codex,agy --task t --prompt-file f.md   # read-only, in parallel
node scripts/orchestrator/orchestrate.mjs pipeline .orchestrator/tasks/<task>.json              # implement -> checks -> review -> fix
node scripts/orchestrator/orchestrate.mjs apply <task> <agent>       # bring an approved branch into the working tree
```

Task file:

```json
{ "id": "rack-flash", "implementer": "codex", "reviewers": ["agy"], "promptFile": "rack-flash.md", "base": "optional ref" }
```

## How it keeps the repo safe

- **Uncommitted work is never touched.** Without `base`, `pipeline` snapshots the working tree (tracked + untracked,
  `.gitignore` respected) into a commit on `orch/base-<id>-<time>` using a temporary index. The working tree, the real
  index, HEAD and the stash stay as they are.
- **One worktree per task and agent**: `.claude/worktrees/orch-<task>-<agent>` on branch `orch/<task>/<agent>`.
  `.claude` is ignored by git (`.git/info/exclude`), eslint and tsconfig. Dependencies resolve from the main
  `node_modules` higher up, so nothing is installed.
- **Sandboxes**: reviewers and `consult` run read-only: `codex -s read-only` is enforced by its sandbox; `agy --mode plan --sandbox` is read-only by instruction only (it still has a write tool), so the pipeline stops if a review leaves the worktree dirty. Implementers get
  `codex -s workspace-write` / `agy --mode accept-edits`, scoped to their worktree.
- **Max 3 fix rounds** (`maxFixRounds`). After that the lead decides.
- The orchestrator commits only on `orch/*` branches. It never pushes, never deletes worktrees or branches, and
  `apply` refuses a patch that does not apply cleanly (`git apply --check` first).

## Output

Everything lands in `.orchestrator/runs/<task>/` (git-ignored locally): each prompt, each answer, raw logs, check
results per round and `report.md`. Patches applied with `apply` are kept there too.

## Cleanup (manual, on purpose)

```bash
git worktree remove .claude/worktrees/orch-<task>-<agent>
git branch -D orch/<task>/<agent> orch/base-<...>
```
