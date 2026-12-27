// Everything about a dressed tee that needs no 3D: its prints, the cloth textures, and the files a customer saves.
import { placements, type Garment, type GarmentColor, type Side } from "@/data/printing";
import { artworkBox, printDimensions, type Transform } from "@/lib/printing/geometry";
import { CUTS, outline, TEX, uvOf, type Cut } from "@/lib/printing/pattern";

export type Layer = {
    id: number;
    side: Side;
    image: HTMLImageElement;
    /** The image at the size the tee needs, quick to paint while it is dragged. */
    picture: HTMLCanvasElement;
    name: string;
    placementId: string;
    transform: Transform;
    /** Mirrored left to right, or top to bottom, before it is turned. */
    flipX?: boolean;
    flipY?: boolean;
};

export type Shirt = { garment: Garment; color: GarmentColor; layers: Layer[] };

export const placementOf = (id: string) => placements.find(item => item.id === id)!;
export const cutOf = (garment: Garment): Cut => CUTS.find(item => item.id === garment.cut)!;

/** Where the artwork sits on its panel, in cm. */
export function layout(state: Layer) {
    const { area } = placementOf(state.placementId);
    const t = state.transform;
    const aspect = state.image.naturalWidth / state.image.naturalHeight;
    return { area, aspect, cx: area.x + t.x * area.w, cy: area.y + t.y * area.h, ...artworkBox(area, aspect, t) };
}

export const printSize = ({ image, placementId, transform }: Layer) =>
    printDimensions(placementOf(placementId).area, image.naturalWidth / image.naturalHeight, transform, image.naturalWidth);

export function shrink(image: HTMLImageElement) {
    const scale = Math.min(1, 1600 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
}

/** Paints one panel, flat as it is cut: cloth, seams, prints. The 3D tee wears it as a texture. */
export function paintPanel(canvas: HTMLCanvasElement, { garment, color, layers }: Shirt, panel: Side) {
    const sleeve = panel === "left" || panel === "right";
    const cut = cutOf(garment);
    const ctx = canvas.getContext("2d")!;
    const unit = canvas.width / TEX;
    const [ox, oy] = uvOf(0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = color.hex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(unit, 0, 0, unit, ox * canvas.width, oy * canvas.height);

    const line = (points: [number, number][], width: number, alpha: number) => {
        ctx.beginPath();
        points.forEach(([x, y]) => ctx.lineTo(x, y));
        ctx.lineWidth = width;
        ctx.strokeStyle = `rgb(0 0 0 / ${alpha})`;
        ctx.stroke();
    };
    const stitches = (points: [number, number][]) => {
        ctx.setLineDash([0.28, 0.1]);
        line(points, 0.07, 0.3);
        ctx.setLineDash([]);
    };
    const across = (y: number): [number, number][] => [[-TEX / 2, y], [TEX / 2, y]];
    const hem = sleeve ? cut.sleeve : cut.long;
    stitches(across(hem - 2.4));
    stitches(across(hem - 1.9));
    if (!sleeve) {
        const { side, hole, shoulder, neck } = outline(cut, panel === "front" ? cut.neckFront : cut.neckBack);
        for (const edge of [side, hole, shoulder]) for (const sign of [1, -1]) {
            const seam = edge.map(([x, y]): [number, number] => [x * sign, y]);
            line(seam, 0.5, 0.12);
            line(seam, 0.1, 0.3);
        }
        line(neck, 0.5, 0.2);
        stitches(neck.map(([x, y]) => [x * 1.05, y + 0.5]));
    }

    for (const layer of layers) {
        if (layer.side !== panel) continue;
        const box = layout(layer);
        ctx.save();
        ctx.translate(box.cx, box.cy);
        ctx.rotate(layer.transform.r * Math.PI / 180);
        ctx.scale(layer.flipX ? -1 : 1, layer.flipY ? -1 : 1);
        ctx.drawImage(layer.picture, -box.w / 2, -box.h / 2, box.w, box.h);
        ctx.restore();
    }
}

export const cm = (value: number) => Math.round(value * 10) / 10;

function download(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement("a"), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60_000); // a busy machine starts the download late
}
const fileName = ({ garment, color }: Shirt) => `innoir-${garment.id}-${color.id}`;

/** One picture with both sides, and each printed sleeve, as they look in 3D. */
export async function saveMockup(shirt: Shirt, shoot: (side: Side, size: number) => HTMLCanvasElement, labels: Record<Side, string>, summary: string) {
    const SIZE = 1500;
    const sides = (["front", "back", "left", "right"] as const).filter((side, i) => i < 2 || shirt.layers.some(item => item.side === side));
    const canvas = document.createElement("canvas");
    canvas.width = SIZE * sides.length;
    canvas.height = SIZE + 300;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#4a4a48";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 50px sans-serif";
    ctx.fillText("INNOIR   /   " + summary, 60, 96, canvas.width - 120);
    ctx.textAlign = "center";
    sides.forEach((side, index) => {
        ctx.drawImage(shoot(side, SIZE), index * SIZE, 110);
        const middle = (index + 0.5) * SIZE;
        ctx.font = "bold 50px sans-serif";
        ctx.fillText(labels[side], middle, SIZE + 190);
        ctx.font = "36px sans-serif";
        ctx.fillText(shirt.layers.filter(item => item.side === side).map(item => {
            const { widthCm, heightCm } = printSize(item);
            return `${item.name} (${Math.round(widthCm)} × ${Math.round(heightCm)} cm)`;
        }).join("  /  "), middle, SIZE + 250, SIZE - 80);
    });
    // Not toBlob: Chrome puts that off while the tee is moving, for seven seconds and more.
    const blob = await fetch(canvas.toDataURL("image/png")).then(res => res.blob());
    if (blob.type !== "image/png") throw new Error("PNG"); // too large a canvas gives an empty address
    download(blob, fileName(shirt) + ".png");
}

/** The design as data: measures for the press, the customer's own files at full size. `readDesign` opens it again. */
export async function saveDesign(shirt: Shirt, sizes: Record<string, number>) {
    const prints = await Promise.all(shirt.layers.map(async layer => {
        const { widthCm, heightCm, dpi } = printSize(layer);
        const { cx, cy } = layout(layer);
        const own = /^(blob|data):/.test(layer.image.src); // the library holds small previews; INNOIR prints from its masters
        const art = layer.image.src.startsWith("blob:") ? await fetch(layer.image.src).then(res => res.blob()).then(blob => new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(blob);
        })) : own ? layer.image.src : new URL(layer.image.src).pathname;
        return {
            name: layer.name, side: layer.side, placement: layer.placementId,
            print: { widthCm: cm(widthCm), heightCm: cm(heightCm), centreRightOfMiddleCm: cm(cx), [/front|back/.test(layer.side) ? "centreBelowNeckPointCm" : "centreBelowSleeveTopCm"]: cm(cy), turnedClockwiseDeg: cm(layer.transform.r), dpi: own ? Math.round(dpi) : undefined },
            transform: layer.transform, flipX: layer.flipX || undefined, flipY: layer.flipY || undefined, art,
        };
    }));
    const file = { innoir: 1, garment: shirt.garment.id, color: shirt.color.id, colorHex: shirt.color.hex, sizes, patternCm: cutOf(shirt.garment), prints };
    download(new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }), fileName(shirt) + ".json");
}
