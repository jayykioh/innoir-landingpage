// Draws the catalogue pages on 2D canvases. The 3D book uses them as textures; without WebGL they are shown as they are.
import { petDesigns, type Ground, type PetDesign, type Print, type Side } from "@/data/printing";
import { folio, pageOfDesign, type Page } from "@/lib/printing/book";

/** Page size in drawing units. A touch wider than A4, so a spread fills more of a wide screen. */
export const PAGE = { w: 1000, h: 1300 } as const;
export const RATIO = PAGE.h / PAGE.w;

export type Action =
    | { type: "select"; id: string }
    | { type: "zoom"; src: string; ground: Ground; label: string }
    | { type: "goto"; page: number }
    | { type: "own" };
export type Hotspot = { x: number; y: number; w: number; h: number; label: string; action: Action };

type Box = { x: number; y: number; w: number; h: number };
type Options = {
    pages: Page[];
    /** Drawing scale: 1 gives 1000 × 1300 px. */
    scale: number;
    /** One page per screen: type and buttons are drawn larger. */
    single: boolean;
    t: (text: string) => string;
    picked: string | null;
};

const PAPER = { light: "#f8f6f0", dark: "#101010" } as const;
const INK = { light: "#121212", dark: "#f2eee4" } as const;
const TILE = { light: "#ebe7dc", dark: "#1d1d1d" } as const;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
export const LOGO = "/printing/catalog/logo.webp";
const SIDE_LABEL: Record<Side, string> = { front: "Mặt trước", back: "Mặt sau" };

const sansFamily = () => getComputedStyle(document.documentElement).getPropertyValue("--font-inter") || "sans-serif";

/** The page fonts must be there before the first drawing: a canvas does not redraw when a font arrives. */
export async function loadFonts(sample: string) {
    const family = sansFamily();
    const fonts = Promise.all([500, 700, 800].map(weight => document.fonts.load(`${weight} 40px ${family}`, sample)));
    await Promise.race([fonts, new Promise(resolve => setTimeout(resolve, 2500))]).catch(() => {});
}

// Repeatable noise, so the paper looks the same on every redraw.
function random(seed: number) {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
}

let grainTile: HTMLCanvasElement | null = null;
function grain() {
    if (grainTile) return grainTile;
    grainTile = document.createElement("canvas");
    grainTile.width = grainTile.height = 256;
    const ctx = grainTile.getContext("2d")!;
    const data = ctx.createImageData(256, 256);
    const next = random(7);
    for (let i = 0; i < data.data.length; i += 4) {
        data.data[i] = data.data[i + 1] = data.data[i + 2] = next() > 0.5 ? 255 : 0;
        data.data[i + 3] = next() * 16;
    }
    ctx.putImageData(data, 0, 0);
    // A few paper fibres.
    ctx.lineWidth = 0.6;
    for (let i = 0; i < 26; i++) {
        const x = next() * 256, y = next() * 256;
        ctx.strokeStyle = next() > 0.5 ? "rgba(255,255,255,0.09)" : "rgba(0,0,0,0.07)";
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + next() * 12, y + next() * 12, x + next() * 26 - 13, y + next() * 26 - 13);
        ctx.stroke();
    }
    return grainTile;
}

type Image = { img: HTMLImageElement; ready: boolean };
const images = new Map<string, Image>();
function image(src: string, onReady: () => void) {
    const known = images.get(src);
    if (known?.ready) return known.img;
    const entry = known ?? { img: new Image(), ready: false };
    if (!known) {
        images.set(src, entry);
        entry.img.src = src;
    }
    entry.img.decode().then(() => { entry.ready = true; onReady(); }, () => { images.delete(src); });
    return null;
}

const segmenter = typeof Intl.Segmenter === "function" ? new Intl.Segmenter(undefined, { granularity: "word" }) : null;

class Pen {
    constructor(readonly ctx: CanvasRenderingContext2D, readonly u: number, private family = sansFamily()) {}

    mono(text: string, x: number, y: number, { size = 24, align = "left", color, weight = 400, track = 0.08 }: { size?: number; align?: CanvasTextAlign; color?: string; weight?: number; track?: number } = {}) {
        const { ctx } = this;
        if (color) ctx.fillStyle = color;
        ctx.font = `${weight} ${size * this.u}px ${MONO}`;
        ctx.letterSpacing = `${size * this.u * track}px`;
        ctx.textAlign = align;
        ctx.textBaseline = "alphabetic";
        ctx.fillText(text, x, y);
        ctx.letterSpacing = "0px";
    }

    /** Wrapped text; returns the y below the last line. */
    paragraph(text: string, x: number, y: number, width: number, size: number, weight = 500, leading = 1.35) {
        const { ctx } = this;
        ctx.font = `${weight} ${size}px ${this.family}`;
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        const parts = segmenter ? [...segmenter.segment(text)].map(part => part.segment) : text.split(/(?<= )/);
        let line = "";
        for (const part of parts) {
            if (line && ctx.measureText((line + part).trimEnd()).width > width) {
                ctx.fillText(line.trim(), x, y);
                y += size * leading;
                line = "";
            }
            line += part;
        }
        ctx.fillText(line.trim(), x, y);
        return y + size * leading;
    }

    /** Largest size at which the text fits the width. */
    fitted(text: string, width: number, max: number, weight = 700) {
        this.ctx.font = `${weight} ${max}px ${this.family}`;
        return Math.min(max, (max * width) / this.ctx.measureText(text).width);
    }

    label(text: string, x: number, y: number, size: number, weight = 700, align: CanvasTextAlign = "left") {
        this.ctx.font = `${weight} ${size}px ${this.family}`;
        this.ctx.textAlign = align;
        this.ctx.textBaseline = "middle";
        this.ctx.fillText(text, x, y);
    }

}

/** Draws pictures at their own proportions and reports where they landed. */
function contain(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, box: Box, align = 0.5): Box {
    if (!img) return box;
    const fit = Math.min(box.w / img.naturalWidth, box.h / img.naturalHeight);
    const w = img.naturalWidth * fit, h = img.naturalHeight * fit;
    const at = { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) * align, w, h };
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, at.x, at.y, w, h);
    return at;
}

function drawPage(ctx: CanvasRenderingContext2D, index: number, o: Options, onReady: () => void): Hotspot[] {
    const page = o.pages[index];
    const u = o.single ? 1.55 : 1;
    const pen = new Pen(ctx, u);
    const { t } = o;
    const spots: Hotspot[] = [];
    const load = (src: string) => image(src, onReady);
    const design: PetDesign | null = "design" in page ? petDesigns[page.design] : null;
    const board = ["cover", "endpaper", "inside", "back"].includes(page.kind);
    const ground: Ground = design ? design.ground : board ? "dark" : "light";
    const ink = INK[ground];
    const spineLeft = o.single || index % 2 === 0;
    const button = (box: Box, text: string, mark: string, label: string, action: Action) => {
        ctx.fillStyle = ink;
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = PAPER[ground];
        const size = pen.fitted(text, box.w - 160, o.single ? 48 : 42);
        pen.label(text, box.x + 36, box.y + box.h / 2, size);
        pen.label(mark, box.x + box.w - 36, box.y + box.h / 2, size, 700, "right");
        spots.push({ ...box, label, action });
    };

    ctx.setTransform(o.scale, 0, 0, o.scale, 0, 0);
    ctx.fillStyle = PAPER[ground];
    ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    ctx.fillStyle = ink;

    if (page.kind === "cover") {
        const logo = load(LOGO);
        if (logo) {
            const box = { x: 150, y: 500, w: 700, h: 190 };
            // Pressed into the board: a dark upper edge and a faint light lower one.
            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,0.95)";
            ctx.shadowOffsetY = -3 * o.scale;
            ctx.shadowBlur = 3 * o.scale;
            contain(ctx, logo, box);
            ctx.shadowColor = "rgba(255,255,255,0.28)";
            ctx.shadowOffsetY = 2 * o.scale;
            ctx.shadowBlur = 1 * o.scale;
            contain(ctx, logo, box);
            ctx.restore();
        }
        pen.mono("PRINT ARCHIVE", 70, 1220, { size: 26 });
        pen.mono("VOL. 01", 930, 1220, { size: 26, align: "right" });
    }

    if (page.kind === "endpaper") {
        contain(ctx, load(LOGO), { x: 90, y: 90, w: 380, h: 80 });
        pen.paragraph(t("Mỗi hình in là một phần trong kho thiết kế của INNOIR."), 90, 1040, 800, 60, 700, 1.3);
    }

    if (page.kind === "index") {
        pen.label(t("Mục lục"), 90, 150, 84, 800);
        // shortcut: one index page, comfortable up to about 20 designs; the contact sheet has no such limit.
        const row = Math.min(76, 990 / petDesigns.length);
        const size = Math.min(42, row * 0.64);
        petDesigns.forEach((item, i) => {
            const y = 240 + i * row;
            const middle = y + row / 2;
            const target = pageOfDesign(i);
            pen.label(item.name, 90, middle, pen.fitted(item.name, 700, size, 700), 700);
            pen.label(String(folio(target, o.pages.length)), 910, middle, size, 500, "right");
            spots.push({ x: 70, y, w: 860, h: row, label: `${item.id} ${item.name}`, action: { type: "goto", page: target } });
        });
    }

    if (page.kind === "art" && design) {
        const lead = design.lead ?? "front";
        const src = design[lead] ?? design.front;
        const at = contain(ctx, load(src), { x: 80, y: 100, w: 840, h: 1040 });
        pen.label(String(folio(index, o.pages.length)), 80, 1220, 36, 500);
        spots.push({ ...at, label: `${t("Phóng to")}: ${design.name}`, action: { type: "zoom", src, ground, label: `${design.id} · ${t(SIDE_LABEL[lead])}` } });
    }

    if (page.kind === "info" && design) {
        const buttons = o.single ? 128 : 116;
        const base = 1240 - buttons;
        pen.label(design.name, 80, 106, pen.fitted(design.name, 640, 72, 800), 800);
        pen.label(design.id, 920, 110, 34, 500, "right");

        const tiles = [design, ...(design.variants ?? [])].flatMap((print: Print) =>
            (["front", "back"] as const).flatMap(side => (print[side] ? [{ print, side, src: print[side] }] : [])));
        const top = 180, height = base - 24 - top;
        const each = (height - 20 * (tiles.length - 1)) / tiles.length;
        tiles.forEach(({ print, side, src }, i) => {
            const box = { x: 80, w: 840, y: top + i * (each + 20), h: each };
            ctx.fillStyle = print.ground === design.ground ? TILE[ground] : PAPER[print.ground];
            ctx.fillRect(box.x, box.y, box.w, box.h);
            contain(ctx, load(src), { x: box.x + 18, y: box.y + 18, w: box.w - 36, h: box.h - 36 });
            spots.push({ ...box, label: `${t("Phóng to")}: ${print.id} ${t(SIDE_LABEL[side])}`, action: { type: "zoom", src, ground: print.ground, label: `${print.id} · ${t(SIDE_LABEL[side])}` } });
        });

        const chosen = [design, ...(design.variants ?? [])].some(print => print.id === o.picked);
        const text = t(chosen ? "Đã chọn" : "Chọn mẫu này");
        button({ x: 80, y: base, w: 840, h: buttons }, text, chosen ? "✓" : "→", `${text}: ${design.id} ${design.name}`, { type: "select", id: design.id });
    }

    if (page.kind === "colophon") {
        const y = pen.paragraph(t("Chưa thấy mẫu hợp với bạn?"), 80, 480, 840, 84, 800, 1.2);
        pen.paragraph(t("Mang thiết kế của bạn tới, tụi mình in giúp."), 80, y + 20, 800, 48, 500, 1.4);
        const height = o.single ? 128 : 116;
        button({ x: 80, y: 1240 - height, w: 840, h: height }, t("Tự thiết kế áo"), "→", t("Tự thiết kế áo"), { type: "own" });
    }

    if (page.kind === "back") {
        const logo = load(LOGO);
        contain(ctx, logo, { x: 360, y: 590, w: 280, h: 90 });
    }

    // Grain on the boards only: over type and artwork it reads as blur. Then the fall of light into the binding.
    if (board) {
        ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
        ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    }
    if (!board || page.kind === "endpaper" || page.kind === "inside") {
        const fold = ctx.createLinearGradient(spineLeft ? 0 : PAGE.w, 0, spineLeft ? 75 : PAGE.w - 75, 0);
        fold.addColorStop(0, `rgba(0,0,0,${ground === "light" ? 0.3 : 0.6})`);
        fold.addColorStop(0.3, `rgba(0,0,0,${ground === "light" ? 0.1 : 0.3})`);
        fold.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fold;
        ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    }
    return spots;
}

export type Sheet = { canvas: HTMLCanvasElement; spots: Hotspot[] };

/** Drawn pages, made on demand and dropped when the reader moves away. */
export class PageStore {
    private sheets = new Map<number, Sheet>();
    constructor(private options: Options, private onRedraw: (page: number) => void) {}

    get(page: number): Sheet {
        const known = this.sheets.get(page);
        if (known) return known;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(PAGE.w * this.options.scale);
        canvas.height = Math.round(PAGE.h * this.options.scale);
        const sheet: Sheet = { canvas, spots: [] };
        this.sheets.set(page, sheet);
        this.draw(page, sheet);
        return sheet;
    }

    private draw(page: number, sheet: Sheet) {
        let queued = false;
        sheet.spots = drawPage(sheet.canvas.getContext("2d")!, page, this.options, () => {
            // Several pictures of one page often finish together: redraw once.
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                if (this.sheets.get(page) !== sheet) return;
                this.draw(page, sheet);
                this.onRedraw(page);
            });
        });
    }

    pick(id: string | null) {
        if (this.options.picked === id) return;
        this.options.picked = id;
        for (const [page, sheet] of this.sheets) {
            if (this.options.pages[page].kind !== "info") continue;
            this.draw(page, sheet);
            this.onRedraw(page);
        }
    }

    keep(pages: Set<number>) {
        for (const page of this.sheets.keys()) if (!pages.has(page)) this.sheets.delete(page);
    }
}
