// Artwork placement relative to a print area, so it survives any preview size.
// x, y: artwork centre as a fraction of the area; s: artwork width as a fraction of the area width; r: degrees.
export type Transform = { x: number; y: number; s: number; r: number };
export type Rect = { x: number; y: number; w: number; h: number };

export const MIN_SCALE = 0.05;

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Artwork size in area units and the axis-aligned box of the rotated artwork. */
export function artworkBox(area: Rect, aspect: number, t: Transform) {
    const w = t.s * area.w;
    const h = w / aspect;
    const rad = (t.r * Math.PI) / 180;
    const cos = Math.abs(Math.cos(rad));
    const sin = Math.abs(Math.sin(rad));
    return { w, h, bw: w * cos + h * sin, bh: w * sin + h * cos };
}

/** Keep the rotated artwork fully inside the print area: shrink first, then move. */
export function clampTransform(area: Rect, aspect: number, t: Transform): Transform {
    const r = ((((t.r + 180) % 360) + 360) % 360) - 180;
    const unit = artworkBox(area, aspect, { x: 0, y: 0, s: 1, r });
    const s = Math.min(Math.max(t.s, MIN_SCALE), area.w / unit.bw, area.h / unit.bh);
    const halfX = (s * unit.bw) / 2 / area.w;
    const halfY = (s * unit.bh) / 2 / area.h;
    return { x: clamp(t.x, halfX, 1 - halfX), y: clamp(t.y, halfY, 1 - halfY), s, r };
}

/** Physical print size and effective DPI, only when the area has a calibrated width. */
export function printDimensions(area: Rect & { widthCm?: number }, aspect: number, t: Transform, pixelWidth: number) {
    if (!area.widthCm) return null;
    const widthCm = t.s * area.widthCm;
    return { widthCm, heightCm: widthCm / aspect, dpi: pixelWidth / (widthCm / 2.54) };
}
