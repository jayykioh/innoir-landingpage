/** Sphere geometry for the community globe. Unit radius; lat 0, lng 0 faces +z, north is +y. */
export type Vec3 = [number, number, number];

/** Where the globe looks first: Southeast Asia, with Da Nang close to the centre. */
export const START = { lat: 14, lng: 113 };

const RAD = Math.PI / 180;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function toVector(lat: number, lng: number): Vec3 {
    const c = Math.cos(lat * RAD);
    return [c * Math.sin(lng * RAD), Math.sin(lat * RAD), c * Math.cos(lng * RAD)];
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const angleBetween = (a: Vec3, b: Vec3) => Math.acos(Math.min(1, Math.max(-1, dot(a, b))));

/** Point i of a Fibonacci sphere: evenly spread, with no crowding at the poles. */
export function fibonacciPoint(i: number, count: number): Vec3 {
    const y = 1 - (2 * i + 1) / count;
    const r = Math.sqrt(1 - y * y);
    const a = i * GOLDEN_ANGLE;
    return [r * Math.sin(a), y, r * Math.cos(a)];
}

/** Unpacks a base64 bitmask (bit i set = point i is land) into flat xyz positions. */
export function landPositions(mask: string, count: number): Float32Array {
    const bytes = Uint8Array.from(atob(mask), (c) => c.charCodeAt(0));
    const out: number[] = [];
    for (let i = 0; i < count; i++) if (bytes[i >> 3] & (1 << (i & 7))) out.push(...fibonacciPoint(i, count));
    return new Float32Array(out);
}

/** Point at t (0 to 1) on the great circle from a to b, lifted higher the further apart they are. */
export function arcPoint(a: Vec3, b: Vec3, t: number): Vec3 {
    const angle = angleBetween(a, b);
    const s = Math.sin(angle);
    const wa = s < 1e-6 ? 1 - t : Math.sin((1 - t) * angle) / s;
    const wb = s < 1e-6 ? t : Math.sin(t * angle) / s;
    const height = 1.002 + (0.015 + 0.27 * (angle / Math.PI)) * 4 * t * (1 - t);
    return [0, 1, 2].map((k) => (a[k] * wa + b[k] * wb) * height) as Vec3;
}
