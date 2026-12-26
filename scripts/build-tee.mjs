// Makes the 3D tees: `npm run tee`.
// Cuts the pattern of a tee, sews it, hangs it on a hanger as cloth, lets a breeze through it, and writes public/printing/tee/<cut>.glb.
// The UVs are the flat pattern itself, so a print keeps its real size and shape.
import { mkdirSync, writeFileSync } from "node:fs";
import { CUTS, outline, standOf, uvOf } from "../src/lib/printing/pattern.ts";

const OUT = "public/printing/tee";
const H = 1.15; // distance between cloth points, cm
const FRAMES = 300, SUB = 14, DT = 1 / 60 / SUB;
// Then a breeze that repeats every LOOP frames, kept as a picture of the cloth every GAIT frames and packed into MODES shapes.
const LOOP = 300, GAIT = 4, MODES = 12;
const only = process.argv[2];

let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const mix = (a, b, t) => a + (b - a) * t;

// ---------- pattern ----------
const length = line => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i][0], p[1] - line[i][1]), 0);
/** n + 1 points at equal distances along a line. */
function spread(line, n = Math.max(1, Math.round(length(line) / H))) {
    const total = length(line), out = [line[0]];
    let i = 0, done = 0;
    for (let k = 1; k < n; k++) {
        const goal = (total * k) / n;
        for (;;) {
            const d = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]);
            if (done + d >= goal) { const t = (goal - done) / d; out.push([mix(line[i][0], line[i + 1][0], t), mix(line[i][1], line[i + 1][1], t)]); break; }
            done += d; i++;
        }
    }
    return [...out, line.at(-1)];
}
const curve = (fn, n = 80) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));

/** Triangles over an outline (Bowyer-Watson, then only what lies inside). */
function mesh(edges) {
    const points = [], index = {};
    for (const [name, line] of edges) {
        index[name] = line.map((p, i) => {
            const old = i === 0 || i === line.length - 1 ? points.findIndex(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 1e-6) : -1;
            return old >= 0 ? old : points.push(p) - 1;
        });
    }
    const ring = edges.flatMap(([, line]) => line.slice(0, -1));
    const inside = (x, y) => {
        let odd = false;
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
            const [ax, ay] = ring[i], [bx, by] = ring[j];
            if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
        }
        return odd;
    };
    const xs = ring.map(p => p[0]), ys = ring.map(p => p[1]);
    const rim = points.length;
    for (let y = Math.min(...ys), row = 0; y < Math.max(...ys); y += H * 0.866, row++) {
        for (let x = Math.min(...xs) + (row % 2 ? H / 2 : 0); x < Math.max(...xs); x += H) {
            const p = [x + (rnd() - 0.5) * H * 0.3, y + (rnd() - 0.5) * H * 0.3];
            if (!inside(...p)) continue;
            let near = Infinity;
            for (let i = 0; i < rim; i++) near = Math.min(near, Math.hypot(points[i][0] - p[0], points[i][1] - p[1]));
            if (near > H * 0.68) points.push(p);
        }
    }
    const n = points.length, all = [...points, [-900, -900], [900, -900], [0, 900]];
    const circle = (a, b, c) => {
        const [ax, ay] = all[a], bx = all[b][0] - ax, by = all[b][1] - ay, cx = all[c][0] - ax, cy = all[c][1] - ay;
        const d = 2 * (bx * cy - by * cx), b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
        const ux = (cy * b2 - by * c2) / d, uy = (bx * c2 - cx * b2) / d;
        return [a, b, c, ax + ux, ay + uy, ux * ux + uy * uy];
    };
    let tris = [circle(n, n + 1, n + 2)];
    for (let i = 0; i < n; i++) {
        const [x, y] = all[i], keep = [], open = new Map();
        for (const t of tris) {
            if ((x - t[3]) ** 2 + (y - t[4]) ** 2 >= t[5] - 1e-9) { keep.push(t); continue; }
            for (const [a, b] of [[t[0], t[1]], [t[1], t[2]], [t[2], t[0]]]) {
                if (!open.delete(b * 1e5 + a)) open.set(a * 1e5 + b, [a, b]);
            }
        }
        for (const [a, b] of open.values()) keep.push(circle(a, b, i));
        tris = keep;
    }
    const faces = [];
    for (const [a, b, c] of tris) {
        if (a >= n || b >= n || c >= n) continue;
        const area = (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]) - (points[b][1] - points[a][1]) * (points[c][0] - points[a][0]);
        if (Math.abs(area) < 1e-3 || !inside((points[a][0] + points[b][0] + points[c][0]) / 3, (points[a][1] + points[b][1] + points[c][1]) / 3)) continue;
        faces.push(area > 0 ? [a, b, c] : [a, c, b]);
    }
    return { points, index, faces };
}

/** Front or back, as seen from outside, y up. */
function body(cut, depth) {
    const { half, long } = cut, up = line => line.map(([x, y]) => [x, -y]);
    const { side, hole, shoulder, neck } = outline(cut, depth);
    const flip = line => line.map(([x, y]) => [-x, y]);
    const [r, h, s] = [side, hole, shoulder].map(line => spread(up(line)));
    const edges = [["hem", spread([[-half, -long], [half, -long]])], ["sideR", r], ["holeR", h], ["shoulderR", s], ["neck", spread(up(neck)).reverse()],
        ["shoulderL", flip(s).reverse()], ["holeL", flip(h).reverse()], ["sideL", flip(r).reverse()]];
    const made = mesh(edges);
    // Every edge from the bottom up, or from left to right.
    for (const name of ["shoulderL", "holeL", "sideL", "neck"]) made.index[name].reverse();
    return made;
}

function sleeve({ sleeve: long, cuff, cap }, count) {
    const top = w => curve(t => [w * (t - 0.5), -cap * (0.5 + 0.5 * Math.cos(2 * Math.PI * t))]);
    let lo = 20, hi = 80;
    while (hi - lo > 1e-4) { const w = (lo + hi) / 2; if (length(top(w)) < count * H) lo = w; else hi = w; }
    const r = spread([[cuff, -long], [lo / 2, -cap]]);
    const made = mesh([["cuff", spread([[-cuff, -long], [cuff, -long]])], ["seamR", r], ["cap", spread(top(lo), count).reverse()], ["seamL", r.map(([x, y]) => [-x, y]).reverse()]]);
    made.index.cap.reverse(); made.index.seamL.reverse();
    return { ...made, width: lo };
}

// ---------- stand ----------
/** Distance to the stand the tee hangs on: its post, shoulders and sleeve rods. */
function standDistance(px, y, z, stand) {
    const x = Math.abs(px);
    let d = Math.hypot(x, z) - stand.post - 1.8; // room for what packing the movement rounds off
    for (const { from: [ax, ay], to: [bx, by], thick, flat } of stand.arms) {
        const dx = bx - ax, dy = by - ay, t = Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0), 1);
        d = Math.min(d, Math.hypot(x - ax - dx * t, y - ay - dy * t, z * flat) - thick);
    }
    return d;
}

// ---------- sewing ----------
function sew(cut) {
    const front = body(cut, cut.neckFront), back = body(cut, cut.neckBack);
    const holes = front.index.holeR.length - 1;
    const parts = [
        { name: "front", ...front }, { name: "back", ...back },
        { name: "sleeve", side: 1, ...sleeve(cut, holes * 2) }, { name: "sleeve", side: -1, ...sleeve(cut, holes * 2) },
    ];
    // The collar: a shorter strip of rib around the neck.
    const loop = front.index.neck.length + back.index.neck.length - 1;
    const rows = 4, tall = cut.collar / rows, wide = H * 0.86;
    const strip = { name: "collar", points: [], faces: [], index: {} };
    for (let j = 0; j <= rows; j++) for (let i = 0; i < loop; i++) strip.points.push([(i - loop / 2) * wide * (1 - 0.1 * (j / rows)), j * tall]);
    for (let j = 0; j < rows; j++) for (let i = 0; i < loop - 1; i++) {
        const a = j * loop + i;
        strip.faces.push([a, a + 1, a + loop + 1], [a, a + loop + 1, a + loop]);
    }
    parts.push(strip);

    let base = 0;
    for (const part of parts) { part.base = base; base += part.points.length; }
    const root = Int32Array.from({ length: base }, (_, i) => i);
    const find = i => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    const stitch = (p, a, q, b) => {
        if (a.length !== b.length) throw new Error("seams differ");
        a.forEach((v, i) => { root[find(p.base + v)] = find(q.base + b[i]); });
    };
    const [f, b, right, left] = parts;
    for (const [one, two] of [["R", "L"], ["L", "R"]]) for (const seam of ["side", "shoulder"]) stitch(f, f.index[seam + one], b, b.index[seam + two]);
    for (const [arm, first, second] of [[right, f, b], [left, b, f]]) {
        stitch(arm, arm.index.cap.slice(0, holes + 1), first, first.index.holeR);
        stitch(arm, arm.index.cap.slice(holes), second, [...second.index.holeL].reverse());
        stitch(arm, arm.index.seamL, arm, arm.index.seamR);
    }
    const low = Array.from({ length: loop }, (_, i) => i);
    stitch(strip, low.slice(0, f.index.neck.length), f, f.index.neck);
    stitch(strip, low.slice(f.index.neck.length - 1), b, b.index.neck);
    for (let j = 0; j <= rows; j++) root[find(strip.base + j * loop)] = find(strip.base + j * loop + loop - 1);

    const id = new Map(), knot = new Int32Array(base);
    for (let i = 0; i < base; i++) { const r = find(i); if (!id.has(r)) id.set(r, id.size); knot[i] = id.get(r); }

    // Before it falls: a wide tube with two more for the sleeves.
    const n = id.size, at = new Float64Array(n * 3), hits = new Uint8Array(n);
    const joint = cut.half - 10, tilt = { c: Math.cos(0.5), s: Math.sin(0.5) }; // sleeves held out
    const place = (part, [x, y], v) => {
        if (part.name === "front" || part.name === "back") {
            const s = part.name === "front" ? 1 : -1;
            const under = Math.max(0, -y - (Math.max(Math.abs(x) - cut.neck, 0) / (cut.half - cut.neck)) * cut.drop);
            return [x * s, y + 2.5, s * 11 * Math.sqrt(Math.max(0, 1 - (x / cut.half) ** 2)) * Math.min(1, Math.sqrt(under / 9))];
        }
        if (part.name === "sleeve") {
            const r = part.width / 2 / Math.PI, a = (x / part.width) * 2 * Math.PI, l = -y + (cut.half - joint) / tilt.c;
            const up = r * Math.cos(a) - 1;
            return [part.side * (joint + tilt.c * l + tilt.s * up), -7 - tilt.s * l + tilt.c * up, -part.side * r * Math.sin(a)];
        }
        const a = ((v % loop) / (loop - 1)) * 2 * Math.PI;
        return [-Math.cos(a) * (cut.neck - 0.5), 3 + y - (Math.sin(a) > 0 ? cut.neckFront * Math.sin(a) : 0), Math.sin(a) * 8];
    };
    for (const part of parts) part.points.forEach((p, v) => {
        const k = knot[part.base + v];
        if (part.name === "collar" && hits[k]) return;
        const q = place(part, p, v);
        for (let c = 0; c < 3; c++) at[k * 3 + c] = (at[k * 3 + c] * hits[k] + q[c]) / (hits[k] + 1);
        hits[k]++;
    });
    return { parts, knot, n, at };
}

// ---------- cloth ----------
function fall(cut, { parts, knot, n, at: x }) {
    const stand = standOf(cut);
    const pairs = new Map(); // edge -> its rest length and the corner on each side
    for (const part of parts) for (const face of part.faces) for (let e = 0; e < 3; e++) {
        const [i, j, o] = [face[e], face[(e + 1) % 3], face[(e + 2) % 3]];
        const [a, b, c] = [i, j, o].map(v => knot[part.base + v]);
        const [p, q, r] = [i, j, o].map(v => part.points[v]);
        const cot = (u, v, w) => { const ax = v[0] - u[0], ay = v[1] - u[1], bx = w[0] - u[0], by = w[1] - u[1]; return (ax * bx + ay * by) / Math.abs(ax * by - ay * bx); };
        const key = Math.min(a, b) * n + Math.max(a, b);
        if (!pairs.has(key)) pairs.set(key, { a: Math.min(a, b), b: Math.max(a, b), rest: 0, sides: [], rib: part.name === "collar" });
        const edge = pairs.get(key);
        edge.rest += Math.hypot(q[0] - p[0], q[1] - p[1]);
        const [atA, atB] = a < b ? [cot(p, q, r), cot(q, r, p)] : [cot(q, r, p), cot(p, q, r)];
        edge.sides.push({ c, atA, atB, ends: part.base + (a < b ? i : j) }); // another end on the other side: a seam
    }
    const edges = [...pairs.values()];
    for (const e of edges) e.rest /= e.sides.length;
    // Shuffled, so that no direction of the cloth is solved first.
    for (let i = edges.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [edges[i], edges[j]] = [edges[j], edges[i]]; }
    const E = edges.length, ea = new Int32Array(E), eb = new Int32Array(E), rest = new Float64Array(E), soft = new Float64Array(E);
    edges.forEach((e, i) => { ea[i] = e.a; eb[i] = e.b; rest[i] = e.rest; soft[i] = (e.rib ? 1e-6 : 6e-7) / DT ** 2; });
    const bends = edges.filter(e => e.sides.length === 2);
    const B = bends.length, bi = new Int32Array(B * 4), bc = new Float64Array(B * 4), bw = new Float64Array(B);
    bends.forEach(({ a, b, sides: [s, t] }, i) => {
        bi.set([a, b, s.c, t.c], i * 4);
        const c = [s.atB + t.atB, s.atA + t.atA, -(s.atA + s.atB), -(t.atA + t.atB)];
        const size = Math.max(1, Math.hypot(...c) / 3);
        bc.set(c.map(v => v / size), i * 4);
        bw[i] = c.reduce((sum, v) => sum + (v / size) ** 2, 0) + 2e-4 / DT ** 2;
    });
    const friends = new Set(pairs.keys());

    const v = new Float64Array(n * 3), p = new Float64Array(n * 3), far = new Float64Array(n);
    const triangles = Int32Array.from(parts.flatMap(part => part.faces.flatMap(face => face.map(i => knot[part.base + i]))));
    const air = new Float64Array(n * 3), keys = [], SEAM = 48; // frames that blend the end into the beginning
    let calmPose;
    // A hanger that does not slip: once the tee has landed, its shoulder seams stay where they touch.
    const front = parts[0], seams = [...front.index.shoulderL, ...front.index.shoulderR].map(i => knot[front.base + i]), held = new Map();
    for (let frame = 0; frame <= FRAMES + LOOP * 2; frame++) {
        if (frame === 75) for (const i of seams) if (far[i] < 0.8) held.set(i * 3, x.slice(i * 3, i * 3 + 3));
        if (frame === FRAMES) calmPose = x.slice();
        if (frame >= FRAMES + LOOP - SEAM && (frame - FRAMES) % GAIT === 0) keys.push(x.slice());
        if (frame >= FRAMES) breeze(air, x, n, triangles, ((frame - FRAMES) / LOOP) * 2 * Math.PI, Math.min((frame - FRAMES) / 60, 1));
        const time = frame / 60;
        const calm = time < 0.3 ? 12 : frame > FRAMES - 80 && frame < FRAMES ? 7 : 1.6;
        for (let s = 0; s < SUB; s++) {
            const keep = Math.exp(-calm * DT), g = -981 * Math.min(1, 0.2 + time) * DT;
            for (let i = 0; i < n; i++) {
                const k = i * 3;
                v[k] += air[k] * DT; v[k + 1] += g + air[k + 1] * DT; v[k + 2] += air[k + 2] * DT;
                for (let c = 0; c < 3; c++) { p[k + c] = x[k + c]; x[k + c] += (v[k + c] *= keep) * DT; }
            }
            for (let i = 0; i < E; i++) {
                const a = ea[i] * 3, b = eb[i] * 3;
                const dx = x[b] - x[a], dy = x[b + 1] - x[a + 1], dz = x[b + 2] - x[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
                const m = (d - rest[i]) / d / (2 + soft[i]);
                x[a] += dx * m; x[a + 1] += dy * m; x[a + 2] += dz * m; x[b] -= dx * m; x[b + 1] -= dy * m; x[b + 2] -= dz * m;
            }
            for (let i = 0; i < B; i++) {
                const q = i * 4, a = bi[q] * 3, b = bi[q + 1] * 3, c = bi[q + 2] * 3, d = bi[q + 3] * 3, ka = bc[q], kb = bc[q + 1], kc = bc[q + 2], kd = bc[q + 3];
                for (let j = 0; j < 3; j++) {
                    const l = -(ka * x[a + j] + kb * x[b + j] + kc * x[c + j] + kd * x[d + j]) / bw[i];
                    x[a + j] += ka * l; x[b + j] += kb * l; x[c + j] += kc * l; x[d + j] += kd * l;
                }
            }
            for (let i = 0; i < n; i++) {
                const k = i * 3;
                if (s % 7 && far[i] > 2.5) continue;
                const d = far[i] = standDistance(x[k], x[k + 1], x[k + 2], stand);
                if (d > 0.35) continue;
                const e = 0.01, gx = standDistance(x[k] + e, x[k + 1], x[k + 2], stand) - d, gy = standDistance(x[k], x[k + 1] + e, x[k + 2], stand) - d, gz = standDistance(x[k], x[k + 1], x[k + 2] + e, stand) - d;
                const l = Math.hypot(gx, gy, gz) || 1, push = 0.35 - d;
                x[k] += gx / l * push; x[k + 1] += gy / l * push; x[k + 2] += gz / l * push;
                for (let c = 0; c < 3; c++) x[k + c] += (p[k + c] - x[k + c]) * 0.35; // friction
            }
            if (s % 2 === 0) apart(x, n, friends);
            for (const [k, spot] of held) x.set(spot, k);
            for (let k = 0; k < n * 3; k++) { v[k] = (x[k] - p[k]) / DT; if (v[k] > 400) v[k] = 400; else if (v[k] < -400) v[k] = -400; }
        }
    }
    const lead = SEAM / GAIT, loop = keys.slice(lead), steps = LOOP / GAIT;
    for (let i = 1; i <= lead; i++) {
        const key = loop[steps - lead + i], before = keys[i];
        for (let k = 0; k < n * 3; k++) key[k] = mix(key[k], before[k], i / lead);
    }
    for (const pose of [calmPose, ...loop]) smooth(pose, n, edges);
    return { rest: calmPose, ...pack(calmPose, loop, n) };
}

/** Pushes the cloth along its normals, in cm/s2: a slow gust, faster ripples across. `turn` runs once around in a loop. */
function breeze(air, x, n, triangles, turn, strength) {
    const normal = new Float64Array(n * 3);
    for (let i = 0; i < triangles.length; i += 3) {
        const a = triangles[i] * 3, b = triangles[i + 1] * 3, c = triangles[i + 2] * 3;
        const ux = x[b] - x[a], uy = x[b + 1] - x[a + 1], uz = x[b + 2] - x[a + 2], wx = x[c] - x[a], wy = x[c + 1] - x[a + 1], wz = x[c + 2] - x[a + 2];
        const mx = uy * wz - uz * wy, my = uz * wx - ux * wz, mz = ux * wy - uy * wx;
        for (const k of [a, b, c]) { normal[k] += mx; normal[k + 1] += my; normal[k + 2] += mz; }
    }
    for (let i = 0; i < n; i++) {
        const k = i * 3, l = Math.hypot(normal[k], normal[k + 1], normal[k + 2]) || 1, px = x[k], py = x[k + 1];
        const wz = 60 * Math.sin(turn) + 60 * Math.sin(2 * turn + px * 0.05 + 1) + 45 * Math.sin(4 * turn + px * 0.1 + py * 0.05), wx = 55 * Math.sin(turn + 1.4) + 40 * Math.sin(3 * turn + py * 0.04);
        const push = ((wx * normal[k] + wz * normal[k + 2]) / l) * strength;
        for (let c = 0; c < 3; c++) air[k + c] = (normal[k + c] / l) * push;
    }
}

/** The movement as a few shapes and how much of each there is at every step (principal components). */
function pack(rest, loop, n) {
    const T = loop.length - 1, moves = loop.slice(0, T).map(key => key.map((v, k) => v - rest[k]));
    const g = moves.map(a => moves.map(b => a.reduce((sum, v, k) => sum + v * b[k], 0)));
    const u = g.map((_, i) => g.map((_, j) => +(i === j)));
    for (let sweep = 0; sweep < 30; sweep++) for (let p = 0; p < T; p++) for (let q = p + 1; q < T; q++) {
        if (Math.abs(g[p][q]) < 1e-9) continue;
        const f = (g[q][q] - g[p][p]) / (2 * g[p][q]), t = (Math.sign(f) || 1) / (Math.abs(f) + Math.sqrt(f * f + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < T; k++) { const a = g[k][p], b = g[k][q]; g[k][p] = c * a - s * b; g[k][q] = s * a + c * b; }
        for (let k = 0; k < T; k++) { const a = g[p][k], b = g[q][k]; g[p][k] = c * a - s * b; g[q][k] = s * a + c * b; }
        for (let k = 0; k < T; k++) { const a = u[k][p], b = u[k][q]; u[k][p] = c * a - s * b; u[k][q] = s * a + c * b; }
    }
    const order = g.map((row, i) => [row[i], i]).sort((a, b) => b[0] - a[0]), shapes = [], weights = Array.from({ length: T + 1 }, () => []);
    for (const [, m] of order.slice(0, MODES)) {
        const shape = new Float64Array(n * 3);
        moves.forEach((move, t) => move.forEach((v, k) => (shape[k] += v * u[t][m])));
        const size = shape.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
        shapes.push(shape.map(v => v / size)); // -1..1; the weight is in cm
        weights.forEach((row, t) => row.push(u[t % T][m] * size));
    }
    let far = 0, off = 0;
    moves.forEach((move, t) => move.forEach((v, k) => {
        far = Math.max(far, Math.abs(v));
        off = Math.max(off, Math.abs(v - shapes.reduce((sum, shape, m) => sum + shape[k] * weights[t][m], 0)));
    }));
    console.log(`  ${n} points, moves up to ${far.toFixed(1)} cm, packed to within ${off.toFixed(2)} cm`);
    return { shapes, weights };
}

/** Takes out the grain of the solver, keeps the folds (Taubin). Weighted by the flat pattern, so prints stay straight. */
function smooth(x, n, edges) {
    const rim = new Uint8Array(n), seams = edges.filter(({ sides: [s, t] }) => s.ends !== t?.ends);
    for (const e of seams) rim[e.a] = rim[e.b] = 1;
    const line = new Set(seams);
    const pull = new Map(edges.map(edge => [edge, edge.sides.reduce((sum, { atA, atB }) => sum + (1 - atA * atB) / (atA + atB), 0)]));
    for (let pass = 0; pass < 40; pass++) {
        const sum = new Float64Array(n * 3), count = new Float64Array(n), by = pass % 2 ? -0.52 : 0.5;
        for (const edge of edges) for (const [i, j] of [[edge.a, edge.b], [edge.b, edge.a]]) {
            if (rim[i] ? !line.has(edge) : pass > 29) continue; // seams and open edges follow themselves only, and longer
            const w = rim[i] ? 1 : pull.get(edge);
            count[i] += w;
            for (let c = 0; c < 3; c++) sum[i * 3 + c] += x[j * 3 + c] * w;
        }
        for (let i = 0; i < n; i++) if (count[i]) for (let c = 0; c < 3; c++) x[i * 3 + c] += (sum[i * 3 + c] / count[i] - x[i * 3 + c]) * by;
    }
}

/** Keeps cloth from passing through cloth. */
const GAP = H * 0.83, CELLS = 1 << 16, heads = new Int32Array(CELLS), nexts = new Int32Array(60000);
function apart(x, n, friends) {
    heads.fill(-1);
    const cell = (a, b, c) => ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) & (CELLS - 1);
    for (let i = 0; i < n; i++) {
        const a = Math.floor(x[i * 3] / GAP), b = Math.floor(x[i * 3 + 1] / GAP), c = Math.floor(x[i * 3 + 2] / GAP);
        for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (let w = -1; w < 2; w++) {
            for (let j = heads[cell(a + u, b + v, c + w)]; j >= 0; j = nexts[j]) {
                const dx = x[i * 3] - x[j * 3], dy = x[i * 3 + 1] - x[j * 3 + 1], dz = x[i * 3 + 2] - x[j * 3 + 2], d2 = dx * dx + dy * dy + dz * dz;
                if (d2 >= GAP * GAP || d2 < 1e-9 || friends.has(j * n + i)) continue; // j < i
                const m = (GAP / Math.sqrt(d2) - 1) * 0.25;
                x[i * 3] += dx * m; x[i * 3 + 1] += dy * m; x[i * 3 + 2] += dz * m; x[j * 3] -= dx * m; x[j * 3 + 1] -= dy * m; x[j * 3 + 2] -= dz * m;
            }
        }
        const h = cell(a, b, c); nexts[i] = heads[h]; heads[h] = i;
    }
}

// ---------- model ----------
function normalsOf(faces, x, n) {
    const out = new Float64Array(n * 3);
    for (const [a, b, c] of faces) {
        const u = [0, 1, 2].map(k => x[b * 3 + k] - x[a * 3 + k]), w = [0, 1, 2].map(k => x[c * 3 + k] - x[a * 3 + k]);
        const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
        for (const v of [a, b, c]) for (let k = 0; k < 3; k++) out[v * 3 + k] += m[k];
    }
    for (let i = 0; i < n; i++) { const l = Math.hypot(out[i * 3], out[i * 3 + 1], out[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) out[i * 3 + k] /= l; }
    return out;
}

/** How much of the sky each point sees on its outer side: depth pictures from many directions. */
function openness(faces, x, normal, n) {
    const R = 300, DIRS = 160, seen = new Float64Array(n), full = new Float64Array(n), depth = new Float32Array(R * R);
    let min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    for (let k = 0; k < n * 3; k++) { min[k % 3] = Math.min(min[k % 3], x[k]); max[k % 3] = Math.max(max[k % 3], x[k]); }
    const mid = min.map((v, i) => (v + max[i]) / 2), size = Math.hypot(...max.map((v, i) => v - min[i])), unit = R / size;
    const s = new Float64Array(n * 3);
    for (let q = 0; q < DIRS; q++) {
        const y = 1 - (2 * q + 1) / DIRS, r = Math.sqrt(1 - y * y), f = q * 2.399963, d = [r * Math.cos(f), y, r * Math.sin(f)];
        const u = Math.abs(d[1]) < 0.9 ? [d[2], 0, -d[0]] : [0, -d[2], d[1]], ul = Math.hypot(...u); u.forEach((_, i) => (u[i] /= ul));
        const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
        for (let i = 0; i < n; i++) {
            const p = [0, 1, 2].map(k => x[i * 3 + k] - mid[k]);
            s[i * 3] = (p[0] * u[0] + p[1] * u[1] + p[2] * u[2]) * unit + R / 2;
            s[i * 3 + 1] = (p[0] * w[0] + p[1] * w[1] + p[2] * w[2]) * unit + R / 2;
            s[i * 3 + 2] = p[0] * d[0] + p[1] * d[1] + p[2] * d[2];
        }
        depth.fill(-1e9);
        for (const [a, b, c] of faces) {
            const ax = s[a * 3], ay = s[a * 3 + 1], bx = s[b * 3], by = s[b * 3 + 1], cx = s[c * 3], cy = s[c * 3 + 1], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
            if (Math.abs(area) < 1e-6) continue;
            for (let py = Math.ceil(Math.min(ay, by, cy)); py <= Math.max(ay, by, cy); py++) for (let px = Math.ceil(Math.min(ax, bx, cx)); px <= Math.max(ax, bx, cx); px++) {
                const g = ((px - ax) * (cy - ay) - (py - ay) * (cx - ax)) / area, h = ((bx - ax) * (py - ay) - (by - ay) * (px - ax)) / area;
                if (g < 0 || h < 0 || g + h > 1) continue;
                const z = s[a * 3 + 2] * (1 - g - h) + s[b * 3 + 2] * g + s[c * 3 + 2] * h;
                if (z > depth[py * R + px]) depth[py * R + px] = z;
            }
        }
        for (let i = 0; i < n; i++) {
            const facing = normal[i * 3] * d[0] + normal[i * 3 + 1] * d[1] + normal[i * 3 + 2] * d[2];
            if (facing <= 0.05) continue;
            const weight = facing * (0.75 + 0.25 * d[1]); // more light from above
            full[i] += weight;
            const o = 0.5 * unit; // from just off the cloth
            const px = Math.round(s[i * 3] + (normal[i * 3] * u[0] + normal[i * 3 + 1] * u[1] + normal[i * 3 + 2] * u[2]) * o), py = Math.round(s[i * 3 + 1] + (normal[i * 3] * w[0] + normal[i * 3 + 1] * w[1] + normal[i * 3 + 2] * w[2]) * o);
            if (depth[py * R + px] <= s[i * 3 + 2] + 0.5 * facing + 0.7) seen[i] += weight;
        }
    }
    return seen.map((v, i) => (full[i] ? v / full[i] : 1));
}

function write(cut, { parts, knot, n }, { rest: x, shapes: sway, weights }) {
    const faces = parts.flatMap(part => part.faces.map(face => face.map(v => knot[part.base + v])));
    const normal = normalsOf(faces, x, n), open = openness(faces, x, normal, n);
    let top = -1e9, low = 1e9;
    for (let i = 0; i < n; i++) { top = Math.max(top, x[i * 3 + 1]); low = Math.min(low, x[i * 3 + 1]); }

    const shapes = {};
    for (const part of parts) {
        const shape = (shapes[part.name] ??= { position: [], normal: [], uv: [], color: [], index: [], knots: [] });
        const base = shape.position.length / 3;
        const put = (k, [px, py], lift = 0, turn = 0, along = [0, 0, 0]) => {
            const m = [0, 1, 2].map(c => normal[k * 3 + c]);
            shape.position.push(...m.map((v, c) => (x[k * 3 + c] + v * lift + (c === 1 ? cut.long / 2 : 0)) / 100));
            const d = m.map((v, c) => v * Math.cos(turn) + along[c] * Math.sin(turn)), l = Math.hypot(...d);
            shape.normal.push(...d.map(v => v / l));
            // The pattern is centred; sleeves and collar only need the scale, for the knit.
            shape.uv.push(...uvOf(px, -py));
            shape.color.push(Math.round(255 * Math.min(1, open[k] ** 0.9 * 1.02)));
            shape.knots.push(k);
            return shape.position.length / 3 - 1;
        };
        part.points.forEach((p, v) => put(knot[part.base + v], p));
        for (const f of part.faces) shape.index.push(...f.map(v => base + v));
        // Cut edges get a rounded lip, so the cloth has a thickness.
        const rows = part.name === "collar" ? part.points.length : 0;
        const rim = part.index.hem ?? part.index.cuff ?? Array.from({ length: rows / 5 }, (_, i) => rows - rows / 5 + i).reverse();
        const thick = rows ? 0.42 : 0.24;
        const centre = [0, 0, 0];
        rim.forEach(v => centre.forEach((_, c) => (centre[c] += x[knot[part.base + v] * 3 + c] / rim.length)));
        const rings = rim.map((v, i) => {
            const k = knot[part.base + v], a = knot[part.base + rim[Math.max(i - 1, 0)]], b = knot[part.base + rim[Math.min(i + 1, rim.length - 1)]];
            const t = [0, 1, 2].map(c => x[b * 3 + c] - x[a * 3 + c]), m = [0, 1, 2].map(c => normal[k * 3 + c]);
            const out = [t[1] * m[2] - t[2] * m[1], t[2] * m[0] - t[0] * m[2], t[0] * m[1] - t[1] * m[0]], l = Math.hypot(...out) || 1;
            out.forEach((_, c) => (out[c] /= l));
            return Array.from({ length: 6 }, (_, j) => {
                const angle = (j / 5) * Math.PI, id = put(k, part.points[v], 0, angle, out), q = shape.position.length - 3;
                for (let c = 0; c < 3; c++) shape.position[q + c] += ((m[c] * (Math.cos(angle) - 1) + out[c] * Math.sin(angle)) * thick) / 200;
                return id;
            });
        });
        for (let i = 0; i + 1 < rings.length; i++) for (let j = 0; j < 5; j++) shape.index.push(rings[i][j], rings[i][j + 1], rings[i + 1][j + 1], rings[i][j], rings[i + 1][j + 1], rings[i + 1][j]);
    }

    // glTF binary: 16-bit positions and UVs, 8-bit normals and shade.
    const chunks = [], views = [], accessors = [], meshes = [], nodes = [];
    let offset = 0;
    const view = (data, target, stride) => {
        const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength), pad = Buffer.alloc((4 - (bytes.length % 4)) % 4);
        chunks.push(bytes, pad);
        views.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length, target, ...(stride && { byteStride: stride }) });
        offset += bytes.length + pad.length;
        return views.length - 1;
    };
    const padded = (Type, list, size, scale) => {
        const count = list.length / size, out = new Type(count * 4);
        for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) out[i * 4 + c] = Math.round(list[i * size + c] * scale);
        return out;
    };
    for (const [name, shape] of Object.entries(shapes)) {
        const count = shape.position.length / 3, add = accessor => accessors.push(accessor) - 1;
        const ends = [0, 1, 2].map(c => shape.position.filter((_, i) => i % 3 === c).map(v => Math.round(v * 32767)));
        const attributes = {
            POSITION: add({ bufferView: view(padded(Int16Array, shape.position, 3, 32767), 34962, 8), componentType: 5122, normalized: true, count, type: "VEC3", min: ends.map(v => v.reduce((a, b) => Math.min(a, b))), max: ends.map(v => v.reduce((a, b) => Math.max(a, b))) }),
            NORMAL: add({ bufferView: view(padded(Int8Array, shape.normal, 3, 127), 34962, 4), componentType: 5120, normalized: true, count, type: "VEC3" }),
            TEXCOORD_0: add({ bufferView: view(Uint16Array.from(shape.uv, v => Math.round(Math.min(Math.max(v, 0), 1) * 65535)), 34962), componentType: 5123, normalized: true, count, type: "VEC2" }),
            COLOR_0: add({ bufferView: view(Uint8Array.from(shape.color.flatMap(v => [v, v, v, 255])), 34962), componentType: 5121, normalized: true, count, type: "VEC4" }),
        };
        const indices = add({ bufferView: view(count > 65535 ? Uint32Array.from(shape.index) : Uint16Array.from(shape.index), 34963), componentType: count > 65535 ? 5125 : 5123, count: shape.index.length, type: "SCALAR" });
        const targets = sway.map(move => {
            const data = new Int8Array(count * 4);
            shape.knots.forEach((k, i) => { for (let c = 0; c < 3; c++) data[i * 4 + c] = Math.round(move[k * 3 + c] * 127); });
            const ends = [0, 1, 2].map(c => { let min = 127, max = -127; for (let i = 0; i < count; i++) { min = Math.min(min, data[i * 4 + c]); max = Math.max(max, data[i * 4 + c]); } return [min, max]; });
            return { POSITION: add({ bufferView: view(data, 34962, 4), componentType: 5120, normalized: true, count, type: "VEC3", min: ends.map(e => e[0]), max: ends.map(e => e[1]) }) };
        });
        meshes.push({ name, primitives: [{ attributes, indices, targets }], weights: sway.map(() => 0) });
        nodes.push({ name, mesh: meshes.length - 1 });
    }
    const times = Float32Array.from(weights, (_, i) => (i * GAIT) / 60);
    const input = accessors.push({ bufferView: view(times), componentType: 5126, count: times.length, type: "SCALAR", min: [0], max: [times.at(-1)] }) - 1;
    const output = accessors.push({ bufferView: view(Float32Array.from(weights.flat(), v => v / 100)), componentType: 5126, count: times.length * MODES, type: "SCALAR" }) - 1;
    const animations = [{ name: "breeze", samplers: [{ input, output, interpolation: "LINEAR" }], channels: nodes.map((_, node) => ({ sampler: 0, target: { node, path: "weights" } })) }];
    const json = Buffer.from(JSON.stringify({
        asset: { version: "2.0", generator: "INNOIR scripts/build-tee.mjs" }, extensionsUsed: ["KHR_mesh_quantization"], extensionsRequired: ["KHR_mesh_quantization"],
        scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, animations, accessors, bufferViews: views, buffers: [{ byteLength: offset }],
    }));
    const text = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, " ")]), head = Buffer.alloc(20), mid = Buffer.alloc(8);
    head.write("glTF"); head.writeUInt32LE(2, 4); head.writeUInt32LE(28 + text.length + offset, 8); head.writeUInt32LE(text.length, 12); head.write("JSON", 16);
    mid.writeUInt32LE(offset, 0); mid.write("BIN\0", 4);
    const file = Buffer.concat([head, text, mid, ...chunks]);
    mkdirSync(OUT, { recursive: true });
    writeFileSync(`${OUT}/${cut.id}.glb`, file);
    console.log(`  ${OUT}/${cut.id}.glb ${(file.length / 1024).toFixed(0)} KB, ${(top - low).toFixed(1)} cm tall`);
}

for (const cut of CUTS) {
    if (only && cut.id !== only) continue;
    console.log(cut.id);
    seed = 7;
    const cloth = sew(cut);
    write(cut, cloth, fall(cut, cloth));
}
