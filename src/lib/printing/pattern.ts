// The cut of each 3D tee, in cm. `npm run tee` sews the models from this; the editor uses it to place prints.
// Estimates of size L: replace with INNOIR's own measurements, then run `npm run tee` again.
export type Cut = {
    id: string;
    /** Half the chest width, laid flat. */
    half: number;
    /** From the neck end of the shoulder to the hem. */
    long: number;
    /** How far the shoulder slopes down. */
    drop: number;
    armhole: number;
    /** Half the width of the neck opening, and its depth. */
    neck: number;
    neckFront: number;
    neckBack: number;
    collar: number;
    sleeve: number;
    /** Half the sleeve opening, unfolded. */
    cuff: number;
    /** Height of the sleeve cap: low for a dropped shoulder. */
    cap: number;
};

export const CUTS: Cut[] = [
    { id: "oversized", half: 59 / 2, long: 73, drop: 4.5, armhole: 25, neck: 9.6, neckFront: 9.5, neckBack: 2.2, collar: 2.5, sleeve: 25, cuff: 21, cap: 5 },
    { id: "basic", half: 52 / 2, long: 71, drop: 4.5, armhole: 22, neck: 9, neckFront: 9, neckBack: 2, collar: 2.1, sleeve: 23, cuff: 17.5, cap: 9 },
];

/** Side of the square texture of one panel, in cm of cloth. */
export const TEX = 78;
const TOP = 0.03;

/** Panels are measured in cm as seen from outside: x from the middle, y down from where the shoulder meets the neck. */
export const uvOf = (x: number, y: number): [number, number] => [x / TEX + 0.5, y / TEX + TOP];
export const cmOf = (u: number, v: number): [number, number] => [(u - 0.5) * TEX, (v - TOP) * TEX];

const curve = (point: (t: number) => [number, number], n = 80) => Array.from({ length: n + 1 }, (_, i) => point(i / n));

/** Right-hand edges of the front or back, from the hem up, and the neck from left to right. */
export function outline({ half, long, drop, armhole, neck }: Cut, neckDepth: number) {
    const bottom = drop + armhole;
    return {
        side: [[half, long], [half, bottom]] as [number, number][],
        hole: curve(t => [half - Math.sin(Math.PI * t) * 1.1, bottom + (drop - bottom) * t]),
        shoulder: [[half, drop], [neck, 0]] as [number, number][],
        neck: curve(t => [-neck * Math.cos(Math.PI * t), neckDepth * Math.max(Math.sin(Math.PI * t), 0) ** 0.8]),
    };
}
