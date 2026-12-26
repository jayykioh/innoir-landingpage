// Draws the tee: real cloth, tinted, with the prints lying in its folds.
import { placements, VIEWBOX, type Garment, type GarmentColor, type Side } from "@/data/printing";
import { artworkBox, type Transform } from "@/lib/printing/geometry";

export type Layer = {
    id: number;
    side: Side;
    image: HTMLImageElement;
    name: string;
    placementId: string;
    transform: Transform;
};

export type Shirt = { garment: Garment; color: GarmentColor; layers: Layer[] };
export type Cloth = Record<Side, HTMLImageElement>;

export const placementOf = (id: string) => placements.find(item => item.id === id)!;

/** Where the artwork sits in preview coordinates for a given transform. */
export function layout(state: Layer) {
    const { area } = placementOf(state.placementId);
    const t = state.transform;
    const aspect = state.image.naturalWidth / state.image.naturalHeight;
    return { area, aspect, cx: area.x + t.x * area.w, cy: area.y + t.y * area.h, ...artworkBox(area, aspect, t) };
}

/** The photographed cloth of both sides, made by `npm run tee`. */
export async function loadCloth(): Promise<Cloth> {
    const [front, back] = await Promise.all(["front", "back"].map(async side => {
        const image = new Image();
        image.src = `/printing/tee/${side}.webp`;
        await image.decode();
        return image;
    }));
    return { front, back };
}

/** Box of the tee in preview coordinates. */
export function teeBox(cloth: HTMLImageElement, garment: Garment) {
    const w = 960 * garment.width, h = (960 * cloth.naturalHeight) / cloth.naturalWidth;
    return { x: (VIEWBOX.w - w) / 2, y: (VIEWBOX.h - h) / 2, w, h };
}

/** Paints one side on a canvas of its own, whatever its size. */
export function paintSide(canvas: HTMLCanvasElement, cloth: Cloth, { garment, color, layers }: Shirt, side: Side) {
    const ctx = canvas.getContext("2d")!;
    const { x, y, w, h } = teeBox(cloth[side], garment);
    ctx.setTransform(canvas.width / VIEWBOX.w, 0, 0, canvas.height / VIEWBOX.h, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingQuality = "high";
    ctx.fillStyle = color.hex;
    ctx.fillRect(0, 0, VIEWBOX.w, VIEWBOX.h);
    for (const layer of layers) {
        if (layer.side !== side) continue;
        const box = layout(layer);
        ctx.save();
        ctx.translate(box.cx, box.cy);
        ctx.rotate(layer.transform.r * Math.PI / 180);
        ctx.drawImage(layer.image, -box.w / 2, -box.h / 2, box.w, box.h);
        ctx.restore();
    }
    // The folds darken cloth and print alike; then everything outside the tee goes.
    ctx.globalCompositeOperation = "multiply";
    ctx.drawImage(cloth[side], x, y, w, h);
    ctx.globalCompositeOperation = "destination-in";
    ctx.drawImage(cloth[side], x, y, w, h);
}

export async function exportMockup(shirt: Shirt, labels: Record<Side, string>, summary: string) {
    const cloth = await loadCloth();
    const canvas = document.createElement("canvas");
    canvas.width = VIEWBOX.w * 3;
    canvas.height = (VIEWBOX.h + 220) * 1.5;
    const ctx = canvas.getContext("2d")!;
    ctx.scale(1.5, 1.5);
    ctx.fillStyle = "#4a4a48";
    ctx.fillRect(0, 0, 2000, VIEWBOX.h + 220);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 34px sans-serif";
    ctx.fillText("INNOIR   /   " + summary, 40, 64, 1920);
    ctx.textAlign = "center";
    for (const side of ["front", "back"] as const) {
        const left = side === "front" ? 0 : VIEWBOX.w;
        const tee = document.createElement("canvas");
        tee.width = VIEWBOX.w * 1.5;
        tee.height = VIEWBOX.h * 1.5;
        paintSide(tee, cloth, shirt, side);
        ctx.drawImage(tee, left, 100, VIEWBOX.w, VIEWBOX.h);
        ctx.font = "bold 34px sans-serif";
        ctx.fillText(labels[side], left + 500, VIEWBOX.h + 146);
        ctx.font = "24px sans-serif";
        ctx.fillText(shirt.layers.filter(item => item.side === side).map(item => item.name).join("  /  "), left + 500, VIEWBOX.h + 186, 930);
    }
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("PNG")), "image/png"));
    const url = URL.createObjectURL(blob);
    const link = Object.assign(document.createElement("a"), { href: url, download: "innoir-" + shirt.garment.id + "-" + shirt.color.id + ".png" });
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}
