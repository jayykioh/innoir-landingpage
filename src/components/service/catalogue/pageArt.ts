// Draws the catalogue pages on 2D canvases. The 3D book uses them as textures; without WebGL they are shown as they are.
import { details, type Ground } from "@/data/printing";
import { folio, type Page } from "@/lib/printing/book";

/** Page size in drawing units. A touch wider than A4, so a spread fills more of a wide screen. */
export const PAGE = { w: 1000, h: 1300 } as const;
export const RATIO = PAGE.h / PAGE.w;

export type Action =
    | { type: "zoom"; src: string; ground: Ground; label: string }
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
};

const PAPER = { light: "#f8f6f0", dark: "#101010" } as const;
const INK = { light: "#121212", dark: "#f2eee4" } as const;
/** The boards and everything drawn on them. */
export const COVER = "#161616";
export const LOGO = "/printing/catalog/logo.webp";
const PATTERN = "/printing/catalog/cover-pattern.webp";
/** Plain tees from the shop photos, and where the print sits on them, as fractions of the picture. */
const TEE = { light: "/photo/collections/shop/ctrl-alt-back.webp", dark: "/photo/collections/shop/inner-child-back.webp" } as const;
const CHEST = { x: 0.275, y: 0.19, w: 0.46, h: 0.64 };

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

/** A long name goes on two lines, broken at the space nearest its middle, so it can be set large. */
function nameLines(name: string) {
    if (name.length < 12) return [name];
    const middle = name.length / 2;
    const at = [...name.matchAll(/ /g)].map(match => match.index).sort((a, b) => Math.abs(a - middle) - Math.abs(b - middle))[0];
    return at === undefined ? [name] : [name.slice(0, at), name.slice(at + 1)];
}

function drawPage(ctx: CanvasRenderingContext2D, index: number, o: Options, onReady: () => void): Hotspot[] {
    const page = o.pages[index];
    const u = o.single ? 1.55 : 1;
    const pen = new Pen(ctx, u);
    const { t } = o;
    const spots: Hotspot[] = [];
    const load = (src: string) => image(src, onReady);
    const design = "design" in page ? details[page.design] : null;
    const board = ["cover", "inside", "back"].includes(page.kind);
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
    ctx.fillStyle = design ? (page.kind === "art" ? design.look.poster : design.look.page) : board ? COVER : PAPER[ground];
    ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    ctx.fillStyle = ink;

    if (board) {
        const pattern = load(PATTERN);
        ctx.globalAlpha = page.kind === "inside" ? 0.07 : 0.13;
        if (pattern) ctx.drawImage(pattern, 0, 0, PAGE.w, PAGE.h);
        ctx.globalAlpha = 1;
    }

    if (page.kind === "cover" || page.kind === "back") {
        // The pattern steps back behind the logo.
        const calm = ctx.createRadialGradient(500, 600, 120, 500, 600, 620);
        calm.addColorStop(0, COVER);
        calm.addColorStop(1, `${COVER}00`);
        ctx.fillStyle = calm;
        ctx.fillRect(0, 0, PAGE.w, PAGE.h);
        contain(ctx, load(LOGO), { x: 110, y: 500, w: 780, h: 200 });
    }

    if (page.kind === "art" && design) {
        const img = load(design.url);
        if (img) {
            const long = img.naturalWidth, short = img.naturalHeight;
            // A long line of lettering runs up the page, or it would be a thin strip.
            const upright = long > short * 2.5;
            const fit = Math.min(PAGE.w / (upright ? short : long), PAGE.h / (upright ? long : short)) * 0.88;
            ctx.save();
            ctx.imageSmoothingQuality = "high";
            ctx.translate(PAGE.w / 2, PAGE.h / 2);
            if (upright) ctx.rotate(-Math.PI / 2);
            ctx.drawImage(img, (-long * fit) / 2, (-short * fit) / 2, long * fit, short * fit);
            ctx.restore();
        }
        spots.push({ x: 0, y: 0, w: PAGE.w, h: PAGE.h, label: `${t("Phóng to")}: ${design.name}`, action: { type: "zoom", src: design.url, ground, label: design.name } });
    }

    if (page.kind === "info" && design) {
        const tee = load(TEE[ground]), print = load(design.url);
        if (print) {
            // The same artwork, far too large, as a tone in the paper.
            const wide = print.naturalWidth > print.naturalHeight * 1.5;
            const long = wide ? print.naturalWidth : print.naturalHeight, short = wide ? print.naturalHeight : print.naturalWidth;
            const fit = Math.max((PAGE.h * 1.15) / long, Math.min((PAGE.w * 0.9) / short, (PAGE.h * 1.9) / long));
            ctx.save();
            ctx.globalAlpha = 0.09;
            ctx.translate(PAGE.w / 2, PAGE.h / 2);
            if (wide) ctx.rotate(-Math.PI / 2);
            ctx.drawImage(print, (-print.naturalWidth * fit) / 2, (-print.naturalHeight * fit) / 2, print.naturalWidth * fit, print.naturalHeight * fit);
            ctx.restore();
        }
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.35)";
        ctx.shadowBlur = 46 * o.scale;
        ctx.shadowOffsetY = 26 * o.scale;
        const at = contain(ctx, tee, { x: 20, y: 150, w: 960, h: 780 });
        ctx.restore();
        if (tee && print) {
            const top = design.pair ? print.naturalHeight / 2 : 0;
            const w = print.naturalWidth, h = print.naturalHeight - top;
            const fit = Math.min((CHEST.w * at.w) / w, (CHEST.h * at.h) / h);
            ctx.drawImage(print, 0, top, w, h, at.x + (CHEST.x + CHEST.w / 2) * at.w - (w * fit) / 2, at.y + CHEST.y * at.h, w * fit, h * fit);
        }
        ctx.fillStyle = design.look.ink;
        pen.label(String(folio(index, o.pages.length)), 930, 84, 34, 700, "right");
        const lines = nameLines(design.name);
        const size = Math.min(...lines.map(line => pen.fitted(line, 860, lines.length > 1 ? 165 : 300, 800)));
        lines.forEach((line, i) => pen.label(line, 70, 1110 + (i - (lines.length - 1) / 2) * size, size, 800));
    }

    if (page.kind === "colophon") {
        const y = pen.paragraph(t("Chưa thấy mẫu hợp với bạn?"), 80, 480, 840, 84, 800, 1.2);
        pen.paragraph(t("Mang thiết kế của bạn tới, tụi mình in giúp."), 80, y + 20, 800, 48, 500, 1.4);
        const height = o.single ? 128 : 116;
        button({ x: 80, y: 1240 - height, w: 840, h: height }, t("Tự thiết kế áo"), "→", t("Tự thiết kế áo"), { type: "own" });
    }

    // Grain on the boards only: over type and artwork it reads as blur. Then the fall of light into the binding.
    if (board) {
        ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
        ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    }
    if (!board || page.kind === "inside") {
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

    keep(pages: Set<number>) {
        for (const page of this.sheets.keys()) if (!pages.has(page)) this.sheets.delete(page);
    }
}
