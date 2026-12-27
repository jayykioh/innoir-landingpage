// Moves the 3D tee: plays the breeze stored in its GLB, lets the hem trail when the tee is turned, and says where on the cloth a print lies.
import * as THREE from "three";
import type { Side } from "@/data/printing";
import { TEX, uvOf, type Cut } from "@/lib/printing/pattern";

export type PanelName = Side | "collar";
export const PANELS: PanelName[] = ["front", "back", "left", "right", "collar"];
/** Spot on the cloth of a panel, given in cm; false outside the panel. */
export type Locate = (x: number, y: number, point: THREE.Vector3, normal: THREE.Vector3) => boolean;

export type Cloth = {
    geometry: Record<PanelName, THREE.BufferGeometry>;
    /** `strength` 0 is the tee at rest; `twist` is how far the hem lags behind, in radians. */
    move: (time: number, strength: number, twist: number) => void;
    locate: Record<Side, Locate>;
    dispose: () => void;
};

export function makeCloth(nodes: Record<string, THREE.Mesh>, clip: THREE.AnimationClip, cut: Cut): Cloth {
    const { times, values } = clip.tracks[0], shapes = values.length / times.length;
    // Panels meet in points that share a place; those points share a normal too, or every seam would show.
    const welded = new Map<string, number>();
    const pieces = PANELS.map(name => {
        // The model holds both sleeves in one piece; here each is a panel with prints of its own.
        const sign = name === "left" ? 1 : name === "right" ? -1 : 0;
        const source = nodes[sign ? "sleeve" : name].geometry, { position, normal, uv, color } = source.attributes;
        const own = Array.from({ length: position.count }, (_, i) => i).filter(i => !sign || position.getX(i) * sign > 0), count = own.length;
        const place = new Map(own.map((from, to) => [from, to]));
        const faces = Array.from(source.index!.array).filter(i => place.has(i)).map(i => place.get(i)!);
        type Source = THREE.BufferAttribute | THREE.InterleavedBufferAttribute;
        const read = (attribute: Source, size = 3) => Float32Array.from({ length: count * size }, (_, k) => attribute.getComponent(own[Math.floor(k / size)], k % size));
        const base = read(position), knot = new Uint32Array(count), hang = new Float32Array(count);
        for (let i = 0; i < count; i++) {
            const key = [0, 1, 2].map(c => Math.round(base[i * 3 + c] * 20000)).join();
            if (!welded.has(key)) welded.set(key, welded.size);
            knot[i] = welded.get(key)!;
            hang[i] = THREE.MathUtils.clamp(0.5 - base[i * 3 + 1] / (cut.long / 100), 0, 1) ** 2;
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute("position", new THREE.BufferAttribute(base.slice(), 3).setUsage(THREE.DynamicDrawUsage));
        geometry.setAttribute("normal", new THREE.BufferAttribute(read(normal), 3).setUsage(THREE.DynamicDrawUsage));
        geometry.setAttribute("uv", new THREE.BufferAttribute(read(uv, 2), 2)).setAttribute("color", new THREE.BufferAttribute(read(color), 3)).setIndex(faces);
        geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.8);
        return { geometry, base, knot, hang, index: faces, moves: source.morphAttributes.position!.map(shape => read(shape)) };
    });
    const sums = new Float32Array(welded.size * 3);

    function move(time: number, strength: number, twist: number) {
        const at = ((time % times[times.length - 1]) / times[1]), key = Math.min(Math.floor(at), times.length - 2), part = at - key;
        sums.fill(0);
        for (const { geometry, base, knot, hang, index, moves } of pieces) {
            const p = geometry.attributes.position.array as Float32Array;
            p.set(base);
            if (strength > 0) for (let m = 0; m < shapes; m++) {
                const weight = THREE.MathUtils.lerp(values[key * shapes + m], values[(key + 1) * shapes + m], part) * strength, shape = moves[m];
                for (let k = 0; k < p.length; k++) p[k] += shape[k] * weight;
            }
            if (twist) for (let i = 0, k = 0; k < p.length; i++, k += 3) {
                const angle = twist * hang[i], cos = Math.cos(angle), sin = Math.sin(angle), x = p[k], z = p[k + 2];
                p[k] = x * cos + z * sin;
                p[k + 2] = z * cos - x * sin;
            }
            for (let i = 0; i < index.length; i += 3) {
                const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3;
                const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], wx = p[c] - p[a], wy = p[c + 1] - p[a + 1], wz = p[c + 2] - p[a + 2];
                const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
                for (let corner = 0; corner < 3; corner++) {
                    const s = knot[index[i + corner]] * 3;
                    sums[s] += nx; sums[s + 1] += ny; sums[s + 2] += nz;
                }
            }
        }
        for (const { geometry, knot } of pieces) {
            const { position, normal } = geometry.attributes, n = normal.array as Float32Array;
            for (let i = 0; i < knot.length; i++) {
                const s = knot[i] * 3, size = Math.hypot(sums[s], sums[s + 1], sums[s + 2]) || 1;
                n[i * 3] = sums[s] / size; n[i * 3 + 1] = sums[s + 1] / size; n[i * 3 + 2] = sums[s + 2] / size;
            }
            position.needsUpdate = normal.needsUpdate = true;
        }
    }
    move(0, 0, 0);

    const geometry = Object.fromEntries(PANELS.map((name, i) => [name, pieces[i].geometry])) as Cloth["geometry"];
    return { geometry, move, locate: { front: locator(geometry.front), back: locator(geometry.back), left: locator(geometry.left), right: locator(geometry.right) }, dispose: () => pieces.forEach(piece => piece.geometry.dispose()) };
}

/** Finds places of the flat pattern on the moving cloth: a grid of half-centimetres that knows its triangles. */
function locator(geometry: THREE.BufferGeometry): Locate {
    const N = TEX * 2, corners = new Uint32Array(N * N * 3), share = new Float32Array(N * N * 3);
    const { uv, position, normal } = geometry.attributes, index = geometry.index!;
    for (let i = 0; i < index.count; i += 3) {
        const v = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
        const [[ax, ay], [bx, by], [cx, cy]] = v.map(k => [uv.getX(k) * N, uv.getY(k) * N]);
        const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
        if (Math.abs(area) < 1e-6) continue;
        for (let y = Math.ceil(Math.min(ay, by, cy)); y <= Math.max(ay, by, cy); y++) for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
            const g = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / area, h = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / area;
            if (g < -1e-3 || h < -1e-3 || g + h > 1.001) continue;
            corners.set(v, (y * N + x) * 3);
            share.set([1 - g - h, g, h], (y * N + x) * 3);
        }
    }
    const spot = new THREE.Vector3();
    return (x, y, point, turned) => {
        const [u, v] = uvOf(x, y).map(value => value * N);
        point.set(0, 0, 0);
        turned.set(0, 0, 0);
        let weight = 0;
        for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
            const cx = Math.floor(u) + i, cy = Math.floor(v) + j, cell = (cy * N + cx) * 3;
            if (cx < 0 || cy < 0 || cx >= N || cy >= N || share[cell] + share[cell + 1] + share[cell + 2] === 0) continue;
            const w = (1 - Math.abs(u - cx)) * (1 - Math.abs(v - cy));
            weight += w;
            for (let k = 0; k < 3; k++) {
                point.addScaledVector(spot.fromBufferAttribute(position, corners[cell + k]), w * share[cell + k]);
                turned.addScaledVector(spot.fromBufferAttribute(normal, corners[cell + k]), w * share[cell + k]);
            }
        }
        if (weight < 1e-3) return false;
        point.divideScalar(weight);
        turned.normalize();
        return true;
    };
}

/** Turning a tee at `turning` radians a second leaves its hem behind; a damped spring brings it back. */
export function trail(state: { twist: number; speed: number; turning: number }, turning: number, step: number) {
    state.speed += (turning - state.turning) * 0.35;
    state.speed -= (48 * state.twist + 4 * state.speed) * step;
    state.twist = THREE.MathUtils.clamp(state.twist + state.speed * step, -0.5, 0.5);
    state.turning = turning;
    if (Math.abs(state.twist) + Math.abs(state.speed) < 1e-4) state.twist = state.speed = 0;
}

/** Tiling relief of the cloth from a height map: knit for the body, ribs for the collar. */
function relief(size: number, repeatCm: number, height: (x: number, y: number) => number) {
    const data = new Uint8Array(size * size * 4);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const at = (dx: number, dy: number) => height(((x + dx + size) % size) / size, ((y + dy + size) % size) / size);
        const normal = new THREE.Vector3(at(-1, 0) - at(1, 0), at(0, -1) - at(0, 1), 1).normalize();
        data.set([normal.x * 127 + 128, normal.y * 127 + 128, normal.z * 127 + 128, 255], (y * size + x) * 4);
    }
    const texture = new THREE.DataTexture(data, size, size);
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.setScalar(TEX / repeatCm);
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.anisotropy = 8;
    texture.needsUpdate = true;
    return texture;
}
const wave = (value: number) => Math.sin(value * 2 * Math.PI);
/** Columns of V-shaped loops, a little uneven. */
const knit = (x: number, y: number) => {
    const column = Math.abs(((x * 12) % 1) - 0.5) * 2;
    return 0.55 * Math.sqrt(1 - column * column * 0.96) + 0.3 * wave(y * 16 + column * 0.5) + 0.35 * wave(x + wave(y) * 0.2) * wave(y * 2 + wave(x) * 0.3);
};
const rib = (x: number) => 1.6 * Math.sqrt(Math.abs(Math.sin(x * 4 * Math.PI)));
export const knitRelief = () => relief(256, 2, knit);
export const ribRelief = () => relief(64, 0.9, rib);
