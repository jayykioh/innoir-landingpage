// The catalogue as a book: which page is where, and how a turning sheet bends. No drawing here.

export type Page =
    | { kind: "cover" | "endpaper" | "index" | "colophon" | "inside" | "back" }
    | { kind: "art" | "info"; design: number };

/** Every page in reading order. Designs always open on a left page, so the total is always even. */
export function buildPages(designs: number): Page[] {
    const spreads = Array.from({ length: designs }, (_, design): Page[] => [{ kind: "art", design }, { kind: "info", design }]);
    return [{ kind: "cover" }, { kind: "endpaper" }, { kind: "index" }, ...spreads.flat(), { kind: "colophon" }, { kind: "inside" }, { kind: "back" }];
}

/** Index of the left page of a design. */
export const pageOfDesign = (design: number) => 3 + design * 2;

/** Printed page number, or null for the covers and endpapers. */
export const folio = (page: number, total: number) => (page >= 2 && page <= total - 3 ? page - 1 : null);
export const folioCount = (total: number) => total - 4;

export type Opening = { left: number | null; right: number | null };

/** Stops the reader can rest on: spreads on a wide screen, single pages on a phone. */
export function buildOpenings(total: number, single: boolean): Opening[] {
    if (single) {
        return Array.from({ length: total }, (_, page) => page)
            .filter(page => page !== 1 && page !== total - 2)
            .map(right => ({ left: null, right }));
    }
    return Array.from({ length: total / 2 + 1 }, (_, i) => ({ left: i ? i * 2 - 1 : null, right: i * 2 < total ? i * 2 : null }));
}

export function openingOf(openings: Opening[], page: number) {
    const found = openings.findIndex(({ left, right }) => (right ?? left ?? 0) >= page);
    return found < 0 ? openings.length - 1 : found;
}

/** Next stop on the way to `target`: a cover is always turned by itself. */
export function nextStop(from: number, target: number, last: number) {
    if (from === 0 && target > 1) return 1;
    if (from === last && target < last - 1) return last - 1;
    if (target === 0 && from > 1) return 1;
    if (target === last && from < last - 1) return last - 1;
    return target;
}

export type Bend = {
    /** 0 = flat on the right stack, 1 = flat on the left stack. */
    p: number;
    /** How far the free edge runs ahead (+) of the spine, or trails it (−). */
    curl: number;
    /** Lifted corner, 0 to 1. */
    peel: number;
    /** Height of the grabbed point, 0 to 1 from the bottom. */
    grab: number;
    /** Stack heights under each side, in page widths. */
    left: number;
    right: number;
};

const GUTTER = 0.06;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/**
 * Cross-section of a sheet at height `v`: points along the sheet from the spine to the free edge, in page widths.
 * The sheet only bends, it never stretches, and it never goes below the stacks.
 */
export function bendRow(bend: Bend, v: number, segments: number, out: Float32Array) {
    const swing = Math.sin(Math.PI * bend.p);
    const away = Math.abs(v - bend.grab);
    let x = 0, z = 0;
    out[0] = out[1] = 0;
    for (let i = 1; i <= segments; i++) {
        const s = (i - 0.5) / segments;
        const lead = Math.sign(bend.curl) * (0.5 - away) * s * 0.16;
        const q = clamp(bend.p + swing * (bend.curl * (s * 2 - 1) + lead), 0, 1);
        // Near the spine the sheet climbs from the binding up to the top of its stack.
        const fall = Math.exp(-s / GUTTER) / GUTTER;
        let angle = Math.min(bend.right * fall, 1.3) * (1 - q) + (Math.PI - Math.min(bend.left * fall, 1.3)) * q;
        const corner = bend.peel * 1.25 * clamp((s - 0.78 - away * 0.55) / 0.22, 0, 1);
        angle = clamp(angle + (bend.p < 0.5 ? corner : -corner), 0, Math.PI);
        x += Math.cos(angle) / segments;
        z += Math.sin(angle) / segments;
        out[i * 2] = x;
        out[i * 2 + 1] = z;
    }
}

/** Where a released sheet goes: its position plus how hard it was thrown. */
export const settle = (p: number, velocity: number) => (p + velocity * 0.22 > 0.5 ? 1 : 0);
