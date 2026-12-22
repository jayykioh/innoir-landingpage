/** Layout and physics of the hanging photo wall. No DOM in here, so it can be tested on its own. */

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
/** Repeatable "random" number from 0 to 1. Integers only: Math.sin differs slightly between Node and browsers, which breaks hydration. */
const noise = (n: number) => {
    let h = Math.imul(n + 1, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
};

export type WallPhoto = { width: number; height: number; tilt: number; sticky: boolean };
export type Card = { row: number; x: number; y: number; width: number; height: number; photoWidth: number; photoHeight: number; tilt: number };
export type Rope = { y: number; sag: number; skew: number; slope: number };
export type Paper = { side: number; top: number; bottom: number; pin: number; sticky: number; rope: number };
export type WallLayout = { width: number; height: number; cards: Card[]; ropes: Rope[]; paper: Paper };

const OVERHANG = 60; // how far outside the screen the ropes are tied
const LOAD = 4; // a photo pulls its point of the rope down a little

export function ropeRestY(rope: Rope, x: number, width: number) {
    const t = (x + OVERHANG) / (width + OVERHANG * 2);
    return rope.y + rope.slope * (t - 0.5) + rope.sag * 4 * t * (1 - t) * (1 + rope.skew * (t - 0.5));
}

/** Splits photos into rows of even width, each with min to max photos. */
function splitRows(units: number[], min: number, max: number, target: number) {
    const best = [0, ...Array<number>(units.length).fill(Infinity)];
    const from = Array<number>(units.length + 1).fill(0);
    for (let end = 1; end <= units.length; end++) {
        let sum = 0;
        for (let start = end - 1; start >= 0 && end - start <= max; start--) {
            sum += units[start];
            // Too few photos is allowed only as a last resort, so any number of photos has a solution.
            const cost = best[start] + (sum - target) ** 2 + (end - start < min ? 100 : 0);
            if (cost < best[end]) { best[end] = cost; from[end] = start; }
        }
    }
    const rows: number[][] = [];
    for (let end = units.length; end > 0; end = from[end]) rows.unshift(Array.from({ length: end - from[end] }, (_, i) => from[end] + i));
    return rows;
}

export function layoutWall(photos: WallPhoto[], width: number): WallLayout {
    const phone = width < 640;
    const tablet = !phone && width < 1024;
    const [min, max, perRow] = phone ? [2, 3, 2.6] : tablet ? [4, 5, 4.6] : [6, 8, clamp(width / 200, 6.4, 7.6)];
    const paper: Paper = phone
        ? { side: 6, top: 18, bottom: 34, pin: 9, sticky: 12, rope: 6 }
        : { side: 8, top: 21, bottom: 38, pin: 10, sticky: 15, rope: 8 };
    const gap = phone ? 11 : 20;
    const margin = phone ? 12 : 24;

    // One unit is the long side of a photo, so portraits and landscapes come out as the same print size.
    const units = photos.map((p) => Math.min(1, p.width / p.height));
    const total = units.reduce((a, b) => a + b, 0);
    const rows = splitRows(units, min, max, total / Math.max(1, Math.round(photos.length / perRow)));
    const free = (row: number[]) => width - margin * 2 - gap * (row.length - 1) - paper.side * 2 * row.length;
    const longSides = rows.map((row) => free(row) / row.reduce((sum, i) => sum + units[i], 0));
    const typical = [...longSides].sort((a, b) => a - b)[rows.length >> 1] ?? 0;

    const cards: Card[] = [];
    const ropes: Rope[] = [];
    let y = 34;
    rows.forEach((row, r) => {
        const long = clamp(longSides[r], typical * 0.9, typical * 1.1);
        const rope: Rope = {
            y: 0,
            sag: (phone ? 13 : 24 + width * 0.006) * mix(0.75, 1.35, noise(r)),
            skew: mix(-0.5, 0.5, noise(r + 50)),
            slope: (phone ? 8 : 20) * mix(-1, 1, noise(r + 90)),
        };
        const widths = row.map((i) => long * units[i] + paper.side * 2);
        const spare = (width - margin * 2 - widths.reduce((a, b) => a + b, 0)) / Math.max(1, row.length - 1);
        const between = Math.min(spare, gap * 2);
        let x = (width - widths.reduce((a, b) => a + b, 0) - between * (row.length - 1)) / 2;
        const placed = row.map((i, k) => {
            const photoWidth = long * units[i];
            const photoHeight = (photoWidth * photos[i].height) / photos[i].width;
            const card: Card = {
                row: r, x: x + widths[k] / 2 + (noise(i + 200) - 0.5) * gap * 0.4, y: 0,
                width: widths[k], height: photoHeight + paper.top + paper.bottom, photoWidth, photoHeight, tilt: photos[i].tilt,
            };
            x += widths[k] + between;
            return card;
        });
        // The rope hangs as high as the photos above it allow, following their real bottoms.
        const above = cards.filter((card) => card.row === r - 1);
        rope.y = above.length
            ? Math.max(...above.map((card) => card.y - paper.pin + card.height - ropeRestY(rope, card.x, width))) + paper.sticky + paper.pin + 6
            : y;
        for (const card of placed) {
            card.y = ropeRestY(rope, card.x, width) + LOAD;
            y = Math.max(y, card.y + card.height);
        }
        ropes.push(rope);
        cards.push(...placed);
    });
    return { width, height: Math.ceil(y + 34), cards, ropes, paper };
}

const GRAVITY = 4200; // px/s², gives a hand-sized print a swing of about a second
const AIR = 1.7; // calms the swing
const TRAIL = 3.2; // wind on the paper: leaves the bottom behind while the hand moves
const INERTIA = 0.3; // share of a jerk that reaches the paper; the rest is lost in its bending
const JERK_RATE = 24; // a mouse moves in small jumps, so speed changes are spread over about 40 ms
const ROPE_SPRING = 95;
const ROPE_LINK = 80; // how much of a pull is passed on to the next photo
const ROPE_DAMPING = 5.5;
const HAND_SPRING = 2600;
const HAND_DAMPING = 96;
const STEP = 1 / 120;
const MAX_ANGLE = 0.95;

/** A point of the rope. Without a body it is where a photo just came off, still bouncing. */
export type Knot = { x: number; y: number; vx: number; vy: number; restX: number; restY: number; body: Body | null };
export type Body = {
    index: number; row: number; knot: Knot | null;
    x: number; y: number; vx: number; vy: number;
    /** Speed a moment ago. The difference with the speed now is what throws the photo about. */
    slowVx: number; slowVy: number;
    /** Distance still to fall to the rope after a drop. */
    dropX: number; dropY: number; dropVx: number; dropVy: number;
    angle: number; spin: number; tilt: number; lean: number; arm: number; scale: number;
};
export type Row = { rope: Rope; knots: Knot[]; awake: boolean; visible: boolean };

export function createWall(layout: WallLayout, reduced = false) {
    const { width, height, ropes, cards } = layout;
    const phone = width < 640;
    const reach = phone ? 90 : 140;
    const spacing = width / (phone ? 2.6 : 7);
    const rows: Row[] = ropes.map((rope) => ({ rope, knots: [], awake: false, visible: false }));
    const bodies: Body[] = cards.map((card, index) => {
        const body: Body = {
            index, row: card.row, knot: null, x: card.x, y: card.y, vx: 0, vy: 0, slowVx: 0, slowVy: 0, dropX: 0, dropY: 0, dropVx: 0, dropVy: 0,
            angle: card.tilt, spin: 0, tilt: card.tilt, lean: 0, arm: card.height * 0.62, scale: 1,
        };
        body.knot = { x: card.x, y: card.y, vx: 0, vy: 0, restX: card.x, restY: card.y, body };
        rows[card.row].knots.push(body.knot);
        return body;
    });
    const hand = { body: null as Body | null, x: 0, y: 0 };
    let spare = 0;

    const restAt = (row: Row, x: number) => ropeRestY(row.rope, x, width) + LOAD;
    const wake = (row: number) => { rows[row].awake = true; };

    /** The rope as a list of points, from one tied end to the other. */
    function line(row: Row) {
        return [
            { x: -OVERHANG, y: ropeRestY(row.rope, -OVERHANG, width) },
            ...row.knots,
            { x: width + OVERHANG, y: ropeRestY(row.rope, width + OVERHANG, width) },
        ];
    }

    function heightAt(row: Row, x: number) {
        const points = line(row);
        const i = clamp(points.findIndex((p) => p.x > x), 1, points.length - 1);
        const [a, b] = [points[i - 1], points[i]];
        return mix(a.y, b.y, clamp((x - a.x) / (b.x - a.x || 1), 0, 1));
    }

    /** Takes the photo off its rope. The rope springs back on its own. */
    function unhook(body: Body) {
        const { knots } = rows[body.row];
        const knot = body.knot!;
        const i = knots.indexOf(knot);
        const points = line(rows[body.row]).map((p) => ("restX" in p ? { x: p.restX, y: p.restY } : p));
        const [a, b] = [points[i], points[i + 2]];
        knot.body = null;
        knot.restX = clamp(knot.restX, Math.min(a.x, b.x), Math.max(a.x, b.x));
        knot.restY = mix(a.y, b.y, clamp((knot.restX - a.x) / (b.x - a.x || 1), 0, 1));
        body.knot = null;
        wake(body.row);
    }

    /** Hangs a photo on the rope closest to where it was let go. `hanging`: it was still pulling on its rope. */
    function hook(body: Body, hanging: boolean) {
        const glideX = clamp(body.vx * 0.07, -110, 110);
        const restX = clamp(body.x + glideX, 16, width - 16);
        const aimY = body.y + clamp(body.vy * 0.05, -60, 60);
        const distance = (row: Row) => Math.abs(restAt(row, restX) - aimY);
        const r = rows.reduce((best, row, i) => (distance(row) < distance(rows[best]) ? i : best), 0);
        const row = rows[r];
        const others = row.knots.filter((k) => k.body);
        const nearest = Math.min(120, ...others.map((k) => Math.abs(k.restX - restX)));
        // The rope gives a little towards the drop, less when another photo is right beside it.
        const give = clamp((aimY - restAt(row, restX)) * 0.35, -10, 40) * (nearest / 120);
        const x = clamp(body.x, 16, width - 16);
        const same = hanging && rows[body.row] === row;
        const knot: Knot = { x, y: same ? body.y : heightAt(row, x), vx: same ? body.vx : 0, vy: same ? body.vy : 0, restX, restY: restAt(row, restX) + give, body };
        body.dropX = body.x - knot.x;
        body.dropY = body.y - knot.y;
        body.dropVx = body.vx - knot.vx;
        body.dropVy = body.vy - knot.vy;
        body.row = r;
        body.knot = knot;
        const at = row.knots.findIndex((k) => k.restX > restX);
        row.knots.splice(at < 0 ? row.knots.length : at, 0, knot);
        wake(r);
    }

    function grab(index: number) {
        const body = bodies[index];
        hand.body = body;
        hand.x = body.x;
        hand.y = body.y;
        body.lean = 0;
        if (body.dropX || body.dropY) unhook(body);
        else wake(body.row);
    }

    function move(x: number, y: number) {
        hand.x = clamp(x, 0, width);
        hand.y = clamp(y, 0, height - 40);
    }

    function release() {
        const body = hand.body;
        if (!body) return;
        hand.body = null;
        const hanging = body.knot;
        if (hanging) rows[body.row].knots.splice(rows[body.row].knots.indexOf(hanging), 1);
        wake(body.row);
        hook(body, hanging !== null);
        if (reduced) rows.forEach((row) => row.awake && settle(row, true));
    }

    function follow(point: { x: number; y: number; vx: number; vy: number }, dt: number) {
        point.vx += (HAND_SPRING * (hand.x - point.x) - HAND_DAMPING * point.vx) * dt;
        point.vy += (HAND_SPRING * (hand.y - point.y) - HAND_DAMPING * point.vy) * dt;
        point.x += point.vx * dt;
        point.y += point.vy * dt;
    }

    function swing(body: Body, x: number, y: number, vx: number, vy: number, dt: number) {
        const ax = (vx - body.slowVx) * JERK_RATE * INERTIA;
        const ay = clamp((vy - body.slowVy) * JERK_RATE * INERTIA, -3000, 3000);
        body.slowVx += (vx - body.slowVx) * JERK_RATE * dt;
        body.slowVy += (vy - body.slowVy) * JERK_RATE * dt;
        Object.assign(body, { x, y, vx, vy });
        const held = hand.body === body;
        const rest = body.tilt + body.lean;
        // Grows quickly for a slow hand and levels off for a fast one.
        const wind = (TRAIL * vx) / (1 + Math.abs(vx) / 1500);
        const pull = ((ax + wind) * Math.cos(body.angle) - (GRAVITY - ay) * Math.sin(body.angle - rest)) / body.arm;
        // Paper that has already swung far meets more air, which keeps a wild shake from flipping it over.
        const air = AIR * (1 + 6 * Math.max(0, Math.abs(body.angle) - 0.45));
        body.spin += (pull - air * body.spin) * dt;
        body.angle += body.spin * dt;
        if (Math.abs(body.angle) > MAX_ANGLE) { body.angle = Math.sign(body.angle) * MAX_ANGLE; body.spin *= -0.2; }
        body.scale += ((held ? 1.07 : 1) - body.scale) * Math.min(1, dt * 12);
    }

    function stepRow(row: Row, dt: number) {
        const { knots } = row;
        const offset = knots.map((k) => ({ x: k.x - k.restX, y: k.y - k.restY }));
        const none = { x: 0, y: 0 };
        knots.forEach((k, i) => {
            if (k.body && k.body === hand.body) return follow(k, dt);
            const u = offset[i];
            const before = offset[i - 1] ?? none;
            const after = offset[i + 1] ?? none;
            const near = (other?: Knot) => ROPE_LINK * clamp(spacing / (Math.abs((other?.restX ?? k.restX + spacing) - k.restX) || 1), 0.3, 1.5);
            const [left, right] = [near(knots[i - 1]), near(knots[i + 1])];
            // A photo pulled up or down also drags its neighbours sideways, towards it.
            const inward = 0.3 * (right * Math.abs(after.y - u.y) - left * Math.abs(before.y - u.y));
            const body = k.body;
            k.vx += (-ROPE_SPRING * u.x + 0.7 * (left * (before.x - u.x) + right * (after.x - u.x)) + inward - ROPE_DAMPING * k.vx) * dt;
            k.vy += (-ROPE_SPRING * u.y + left * (before.y - u.y) + right * (after.y - u.y) - ROPE_DAMPING * k.vy + (body ? body.dropY * 22 : 0)) * dt;
            k.x += k.vx * dt;
            k.y += k.vy * dt;
        });
        let still = true;
        for (const k of knots) {
            if (Math.abs(k.x - k.restX) + Math.abs(k.y - k.restY) > 0.15 || Math.abs(k.vx) + Math.abs(k.vy) > 1.5) still = false;
            const body = k.body;
            if (!body) continue;
            for (const [d, v] of [["dropX", "dropVx"], ["dropY", "dropVy"]] as const) {
                body[v] += (-190 * body[d] - 24 * body[v]) * dt;
                body[d] += body[v] * dt;
                if (Math.abs(body[d]) < 0.1 && Math.abs(body[v]) < 2) body[d] = body[v] = 0;
            }
            swing(body, k.x + body.dropX, k.y + body.dropY, k.vx + body.dropVx, k.vy + body.dropVy, dt);
            if (hand.body === body || body.dropX || body.dropY || Math.abs(body.spin) > 0.012 || Math.abs(body.angle - body.tilt - body.lean) > 0.002 || body.scale > 1.001) still = false;
        }
        if (still) settle(row);
    }

    /** Puts everything on a rope exactly at rest and lets it sleep. */
    function settle(row: Row, draw = false) {
        row.knots = row.knots.filter((k) => k.body);
        for (const k of row.knots) {
            Object.assign(k, { x: k.restX, y: k.restY, vx: 0, vy: 0 });
            Object.assign(k.body!, { x: k.restX, y: k.restY, vx: 0, vy: 0, slowVx: 0, slowVy: 0, dropX: 0, dropY: 0, dropVx: 0, dropVy: 0, spin: 0, angle: k.body!.tilt + k.body!.lean, scale: 1 });
        }
        row.awake = draw;
    }

    /** Moves time forward. Returns the rows that changed and whether anything is still moving. */
    function advance(seconds: number) {
        const changed = new Set(rows.filter((row) => row.awake));
        spare = Math.min(spare + seconds, 0.05);
        while (spare >= STEP) {
            spare -= STEP;
            const body = hand.body;
            if (body?.knot) {
                const { x, y, restX, restY } = body.knot;
                if (Math.hypot(x - restX, y - restY) > reach) { unhook(body); changed.add(rows[body.row]); }
            }
            if (body && !body.knot) {
                const point = { x: body.x, y: body.y, vx: body.vx, vy: body.vy };
                follow(point, STEP);
                swing(body, point.x, point.y, point.vx, point.vy, STEP);
            }
            for (const row of rows) {
                if (!row.awake) continue;
                if (reduced || (!row.visible && hand.body?.row !== rows.indexOf(row))) {
                    const held = hand.body?.knot && row.knots.includes(hand.body.knot) ? hand.body.knot : null;
                    settle(row);
                    if (held) { Object.assign(held, { x: hand.x, y: hand.y }); Object.assign(held.body!, { x: hand.x, y: hand.y }); row.awake = true; }
                } else stepRow(row, STEP);
            }
            if (reduced && hand.body && !hand.body.knot) Object.assign(hand.body, { x: hand.x, y: hand.y, vx: 0, vy: 0, angle: hand.body.tilt, spin: 0 });
        }
        return { changed, moving: hand.body !== null || rows.some((row) => row.awake) };
    }

    function lean(index: number, angle: number) {
        if (reduced || bodies[index] === hand.body) return;
        bodies[index].lean = angle;
        wake(bodies[index].row);
    }

    /** A breath of air for a row, each photo on its own beat. */
    function stir(row: number) {
        if (reduced) return;
        for (const { body } of rows[row].knots) if (body) body.spin += mix(-0.55, 0.55, noise(body.index + 7));
        wake(row);
    }

    return { rows, bodies, hand, line, grab, move, release, advance, lean, stir, wake };
}

export type Wall = ReturnType<typeof createWall>;
