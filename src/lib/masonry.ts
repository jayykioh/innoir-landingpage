export type Placed = { col: number; row: number; span: 1 | 2; rows: number };

/** Rows per column width: a photo spans the rows its own ratio needs, so nothing is cropped. */
export const ROWS = 24;
const TOLERANCE = 2;

/**
 * Packs photos in order, each into the shortest column. Landscapes and every fifth photo take two columns,
 * but only where two neighbours are level, so no hole opens above them. Same input, same layout: adding
 * photos at the end never moves the earlier ones.
 */
export function pack(ratios: number[], columns: number): Placed[] {
    const heights = Array<number>(columns).fill(0);
    let owed = 0;
    return ratios.map((ratio, i) => {
        if (i % 5 === 0) owed++;
        const lowest = Math.min(...heights);
        const wantsTwo = ratio > 1 || owed > 0;
        const pair = wantsTwo ? heights.findIndex((h, c) => c < columns - 1 && Math.abs(h - heights[c + 1]) <= TOLERANCE && Math.min(h, heights[c + 1]) === lowest) : -1;
        const span = pair < 0 ? 1 : 2;
        const col = pair < 0 ? heights.indexOf(lowest) : pair;
        const row = pair < 0 ? lowest : Math.max(heights[pair], heights[pair + 1]);
        const rows = Math.round((ROWS * span) / ratio);
        if (span === 2) owed = Math.max(0, owed - 1);
        for (let c = col; c < col + span; c++) heights[c] = row + rows;
        return { col, row, span, rows };
    });
}
