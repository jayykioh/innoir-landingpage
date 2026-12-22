/** Draws hemp rope: one strip of twisted fibres is shaded pixel by pixel, then laid along a curve in short slices. */
const LENGTH = 432; // of the strip, in px, before it repeats
const SLICE = 3;

const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise that repeats every `wrap` along x, so the strip has no seam. */
function noise(x: number, y: number, wrap: number) {
    const [xi, yi] = [Math.floor(x), Math.floor(y)];
    const ease = (v: number) => v * v * (3 - 2 * v);
    const [fx, fy] = [ease(x - xi), ease(y - yi)];
    const at = (a: number, b: number) => hash(((a % wrap) + wrap) % wrap, b);
    return (at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx) * (1 - fy) + (at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx) * fy;
}

const DARK = [44, 28, 15];
const MIDDLE = [158, 119, 72];
const LIGHT = [240, 214, 168];

export type RopeStrip = { image: HTMLCanvasElement; thickness: number; height: number; middle: number; scale: number };

export function makeRope(thickness: number, scale: number): RopeStrip {
    const radius = thickness / 2;
    const middle = radius + 4;
    const height = middle * 2;
    const image = document.createElement("canvas");
    image.width = LENGTH * scale;
    image.height = Math.ceil(height * scale);
    const g = image.getContext("2d")!;
    const pixels = g.createImageData(image.width, image.height);
    const strands = Math.round(LENGTH / (thickness * 0.8));
    const pitch = LENGTH / strands;

    for (let py = 0; py < image.height; py++) for (let px = 0; px < image.width; px++) {
        const x = px / scale;
        const y = py / scale - middle;
        const around = Math.asin(Math.max(-1, Math.min(1, y / radius))) / (Math.PI / 2);
        // Strands run diagonally and curl over the edge of the rope.
        const turn = x / pitch + around * 0.85 + (noise(x / 9, 3, LENGTH / 9) - 0.5) * 0.16;
        const across = (turn - Math.floor(turn)) * 2 - 1;
        const strand = ((Math.floor(turn) % strands) + strands) % strands;
        const round = Math.sqrt(1 - across * across * 0.94);
        const edge = radius * (0.8 + 0.2 * round);
        const cover = Math.max(0, Math.min(1, (edge - Math.abs(y)) * scale + 0.5));

        const ny = Math.max(-1, Math.min(1, y / edge));
        const nz = Math.sqrt(1 - ny * ny);
        const light = Math.max(0, across * -0.5 * 0.42 + ny * -0.62 + nz * 0.62 * (0.55 + 0.45 * round));
        const crease = Math.min(1, 0.22 + round * 0.95) * (0.45 + 0.55 * nz);
        // Fibres follow the strand: fine across it, long along it.
        const fibre = noise(strand * 7 + across * 5.5 + 40, y * 0.35 + strand, 1e6) * 0.6 + noise(strand * 13 + across * 13 + 90, y * 0.8, 1e6) * 0.4;
        const tone = Math.max(0, Math.min(1, (0.16 + light * 0.95) * crease * (0.62 + fibre * 0.72) * (0.9 + hash(strand, 5) * 0.2)));
        const [from, to, t] = tone < 0.45 ? [DARK, MIDDLE, tone / 0.45] : [MIDDLE, LIGHT, (tone - 0.45) / 0.55];
        const i = (py * image.width + px) * 4;
        for (let c = 0; c < 3; c++) pixels.data[i + c] = from[c] + (to[c] - from[c]) * t;
        pixels.data[i + 3] = cover * 255;
    }
    g.putImageData(pixels, 0, 0);

    // Loose hairs.
    g.scale(scale, scale);
    g.lineCap = "round";
    for (let i = 0; i < LENGTH / 3.2; i++) {
        const side = hash(i, 1) < 0.5 ? -1 : 1;
        const x = 6 + hash(i, 2) * (LENGTH - 12);
        const y = middle + side * radius * (0.55 + hash(i, 3) * 0.35);
        const run = (hash(i, 4) - 0.3) * 7;
        g.strokeStyle = `rgb(${hash(i, 6) < 0.5 ? "214 184 134" : "150 114 72"} / ${0.25 + hash(i, 7) * 0.4})`;
        g.lineWidth = 0.35 + hash(i, 8) * 0.25;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + run * 0.6, y + side * 0.6, x + run, y + side * (1 + hash(i, 9) * 1.9));
        g.stroke();
    }
    return { image, thickness, height, middle, scale };
}

type Point = { x: number; y: number };

/** Between two photos the rope hangs a little under its own weight. */
function curve(points: Point[]) {
    const out: Point[] = [points[0]];
    for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        const slack = Math.min(5, (length * length) / 14000);
        const steps = Math.max(1, Math.ceil(length / 10));
        for (let s = 1; s <= steps; s++) {
            const t = s / steps;
            out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + slack * 4 * t * (1 - t) });
        }
    }
    return out;
}

/** Draws into a canvas that is only as tall as the rope needs right now. `origin` is the y of its parent. */
export function drawRope(canvas: HTMLCanvasElement, strip: RopeStrip, points: Point[], width: number, origin: number, offset: number) {
    const path = curve(points);
    const inside = path.filter((p) => p.x > -40 && p.x < width + 40);
    const top = Math.floor((Math.min(...inside.map((p) => p.y)) - strip.height * 2) / 32) * 32;
    const height = Math.ceil((Math.max(...inside.map((p) => p.y)) + strip.height * 2 - top) / 32) * 32;
    const { scale } = strip;
    if (canvas.width !== Math.round(width * scale) || canvas.height !== height * scale) {
        canvas.width = Math.round(width * scale);
        canvas.height = height * scale;
        canvas.style.height = `${height}px`;
    }
    canvas.style.transform = `translateY(${top - origin}px)`;
    const g = canvas.getContext("2d")!;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);

    // The shadow it throws on the paper: a few soft strokes, lower and slightly to the side.
    g.setTransform(scale, 0, 0, scale, 1.5 * scale, (strip.thickness * 0.55 - top) * scale);
    g.beginPath();
    path.forEach((p) => g.lineTo(p.x, p.y));
    g.lineJoin = "round";
    g.strokeStyle = "rgb(20 12 4 / 0.075)";
    for (const spread of [0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8]) { g.lineWidth = strip.thickness * spread; g.stroke(); }

    let along = offset;
    let carry = 0;
    for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]];
        const length = Math.hypot(b.x - a.x, b.y - a.y);
        if (!length) continue;
        const [cos, sin] = [(b.x - a.x) / length, (b.y - a.y) / length];
        for (; carry < length; carry += SLICE) {
            const from = along % (LENGTH - SLICE * 2);
            along += SLICE;
            g.setTransform(cos * scale, sin * scale, -sin * scale, cos * scale, (a.x + cos * carry) * scale, (a.y + sin * carry - top) * scale);
            g.drawImage(strip.image, from * scale, 0, (SLICE + 0.7) * scale, strip.image.height, 0, -strip.middle, SLICE + 0.7, strip.height);
        }
        carry -= length;
    }
}
