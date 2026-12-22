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

const PAPER = { light: "#f2eee4", dark: "#101010" } as const;
const INK = { light: "#121212", dark: "#f2eee4" } as const;
const TILE = { light: "#e5e0d3", dark: "#1d1d1d" } as const;
const MONO = "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace";
export const LOGO = "/printing/catalog/logo.webp";
const SIDE_LABEL: Record<Side, string> = { front: "Mặt trước", back: "Mặt sau" };

const sansFamily = () => getComputedStyle(document.documentElement).getPropertyValue("--font-inter") || "sans-serif";

/** The page fonts must be there before the first drawing: a canvas does not redraw when a font arrives. */
export async function loadFonts(sample: string) {
    const family = sansFamily();
    const fonts = Promise.all([500, 800, 900].map(weight => document.fonts.load(`${weight} 40px ${family}`, sample)));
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

    /** Stretches heavy type to exactly fill a box. */
    stretch(text: string, box: Box, weight = 900) {
        const { ctx } = this;
        ctx.save();
        ctx.font = `${weight} 200px ${this.family}`;
        ctx.letterSpacing = "-6px";
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        const m = ctx.measureText(text);
        const width = m.actualBoundingBoxLeft + m.actualBoundingBoxRight;
        const height = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
        ctx.translate(box.x, box.y);
        ctx.scale(box.w / width, box.h / height);
        ctx.fillText(text, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent);
        ctx.restore();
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

    rule(x: number, y: number, w: number, alpha = 1) {
        this.ctx.globalAlpha = alpha;
        this.ctx.fillRect(x, y, w, 2);
        this.ctx.globalAlpha = 1;
    }

    barcode(x: number, y: number, w: number, h: number, seed: number) {
        const next = random(seed);
        for (let at = 0; at < w;) {
            const bar = 2 + Math.floor(next() * 4) * 2;
            this.ctx.fillRect(x + at, y, Math.min(bar, w - at), h);
            at += bar + 3 + Math.floor(next() * 3) * 2;
        }
    }

    /** Printer's crop marks around the artwork. */
    crops(box: Box) {
        const { ctx } = this;
        ctx.save();
        ctx.globalAlpha = 0.45;
        for (const [x, dx] of [[box.x, -1], [box.x + box.w, 1]] as const) {
            for (const [y, dy] of [[box.y, -1], [box.y + box.h, 1]] as const) {
                ctx.fillRect(dx < 0 ? x - 26 : x + 8, y - 1, 18, 2);
                ctx.fillRect(x - 1, dy < 0 ? y - 26 : y + 8, 2, 18);
            }
        }
        ctx.restore();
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

/** Name broken into lines of similar length for the big type. */
function nameLines(name: string) {
    const words = name.split(" ");
    if (name.length <= 10) return [name];
    const target = name.length / (name.length > 18 ? 3 : 2);
    const lines = [""];
    for (const word of words) {
        const last = lines[lines.length - 1];
        if (last && last.length + word.length > target + 2) lines.push(word);
        else lines[lines.length - 1] = last ? `${last} ${word}` : word;
    }
    return lines;
}

function drawPage(ctx: CanvasRenderingContext2D, index: number, o: Options, onReady: () => void): Hotspot[] {
    const page = o.pages[index];
    const u = o.single ? 1.55 : 1;
    const pen = new Pen(ctx, u);
    const { t } = o;
    const upper = (text: string) => t(text).toLocaleUpperCase();
    const spots: Hotspot[] = [];
    const load = (src: string) => image(src, onReady);
    const design: PetDesign | null = "design" in page ? petDesigns[page.design] : null;
    const board = ["cover", "endpaper", "inside", "back"].includes(page.kind);
    const ground: Ground = design ? design.ground : board ? "dark" : "light";
    const ink = INK[ground];
    const spineLeft = o.single || index % 2 === 0;

    ctx.setTransform(o.scale, 0, 0, o.scale, 0, 0);
    ctx.fillStyle = PAPER[ground];
    ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    ctx.fillStyle = ink;

    if (page.kind === "cover") {
        pen.mono("INNOIR®", 70, 110, { size: 25 });
        pen.mono("VOL. 01", 930, 110, { size: 25, align: "right" });
        pen.rule(70, 140, 860, 0.35);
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
        pen.mono("PRINT ARCHIVE", 500, 770, { size: 30, align: "center", track: 0.42 });
        pen.rule(70, 1060, 860, 0.35);
        ["PET TRANSFER COLLECTION", "DA NANG, VIETNAM", "2026"].forEach((line, i) => pen.mono(line, 70, 1112 + i * 42 * Math.min(u, 1.25), { size: 23 }));
        pen.barcode(740, 1090, 190, 90, 2026);
        pen.mono("INR-PA-01", 930, 1212, { size: 16, align: "right" });
    }

    if (page.kind === "endpaper") {
        pen.mono("INNOIR® / PRINT ARCHIVE", 70, 110, { size: 21 });
        ctx.globalAlpha = 0.1;
        for (let i = 0; i < 5; i++) pen.stretch("INNOIR", { x: 70, y: 200 + i * 130, w: 860, h: 26 + i * 22 });
        ctx.globalAlpha = 1;
        pen.paragraph(t("Mỗi hình in là một phần trong kho thiết kế của INNOIR."), 70, 990, 760, 48, 700, 1.3);
        pen.mono("VOL. 01 — DA NANG, VIETNAM", 70, 1235, { size: 21 });
    }

    if (page.kind === "index") {
        pen.mono("INNOIR® PRINT ARCHIVE", 70, 90);
        pen.mono("VOL. 01", 930, 90, { align: "right" });
        pen.stretch("CONTENTS", { x: 70, y: 124, w: 860, h: 118 });
        pen.mono("/ INDEX", 70, 290, { size: 24 });
        pen.mono(String(petDesigns.length).padStart(2, "0"), 930, 290, { size: 24, align: "right" });
        // shortcut: one index page, comfortable up to about 24 designs; the contact sheet has no such limit.
        const row = Math.min(72, 900 / petDesigns.length);
        petDesigns.forEach((item, i) => {
            const y = 318 + i * row;
            pen.rule(70, y, 860, 0.22);
            const middle = y + row / 2 + 1;
            const size = Math.min(o.single ? 38 : 30, row * 0.62);
            ctx.font = `400 ${size * 0.8}px ${MONO}`;
            ctx.textBaseline = "middle";
            ctx.textAlign = "left";
            ctx.fillText(String(i + 1).padStart(2, "0"), 70, middle);
            pen.label(item.name, 170, middle, pen.fitted(item.name, 640, size, 800), 800);
            ctx.font = `400 ${size * 0.8}px ${MONO}`;
            ctx.textAlign = "right";
            const target = pageOfDesign(i);
            ctx.fillText(String(folio(target, o.pages.length)).padStart(3, "0"), 930, middle);
            spots.push({ x: 70, y, w: 860, h: row, label: `${item.id} ${item.name}`, action: { type: "goto", page: target } });
        });
        pen.rule(70, 318 + petDesigns.length * row, 860, 0.22);
    }

    if (page.kind === "art" && design) {
        const lead = design.lead ?? "front";
        const src = design[lead] ?? design.front;
        const img = load(src);
        const number = String(page.design + 1).padStart(2, "0");
        pen.mono("INNOIR®", 60, 86);
        pen.mono(design.id, 940, 86, { align: "right" });
        let area: Box;
        if (design.layout === "type") {
            const lines = nameLines(design.name);
            const height = 400 / lines.length;
            lines.forEach((line, i) => pen.stretch(line, { x: 60, y: 130 + i * height, w: 880, h: height - 18 }));
            area = { x: 90, y: 580, w: 820, h: 560 };
        } else if (design.layout === "plate") {
            area = { x: 120, y: 190, w: 760, h: 760 };
            pen.crops({ x: 80, y: 150, w: 840, h: 840 });
            const size = pen.fitted(design.name, 700, 60, 900);
            pen.label(number, 60, 1110, 60 * Math.min(u, 1.2), 900);
            ctx.textBaseline = "alphabetic";
            pen.label(design.name, 200, 1110, size, 900);
            pen.rule(60, 1050, 880);
        } else {
            area = { x: 60, y: 140, w: 880, h: 1020 };
        }
        const at = contain(ctx, img, area);
        ctx.fillStyle = ink;
        pen.mono(`${design.collection} COLLECTION`, 940, 1248, { size: 22, align: "right" });
        pen.mono(String(folio(index, o.pages.length)).padStart(3, "0"), 60, 1248);
        spots.push({ ...at, label: `${t("Phóng to")}: ${design.name}`, action: { type: "zoom", src, ground, label: `${design.id} · ${t(SIDE_LABEL[lead])}` } });
    }

    if (page.kind === "info" && design) {
        const number = String(page.design + 1).padStart(2, "0");
        const buttons = o.single ? 128 : 92;
        const base = 1200 - buttons;
        const nameTop = base - 190;
        pen.mono(`${number} / ${design.name}`, 60, 86, { size: design.name.length > 16 ? 18 : 24 });
        pen.mono(design.id, 940, 86, { align: "right" });
        pen.rule(60, 108, 880);

        const tiles = [design, ...(design.variants ?? [])].flatMap((print: Print) =>
            (["front", "back"] as const).flatMap(side => (print[side] ? [{ print, side, src: print[side] }] : [])));
        const top = 140, bottom = nameTop - 36;
        const mockupImage = design.mockup ? load(design.mockup) : null;
        const wide = design.layout === "type";
        // The finished tee on one side, the separate prints on the other; the side alternates with the layout.
        const photo: Box = design.layout === "plate" ? { x: 440, y: top, w: 500, h: bottom - top } : { x: 60, y: top, w: wide ? 560 : 500, h: bottom - top };
        const column: Box = design.layout === "plate"
            ? { x: 60, y: top, w: 350, h: bottom - top }
            : { x: photo.x + photo.w + 30, y: top, w: 880 - photo.w - 30, h: bottom - top };
        if (design.mockup) {
            ctx.fillStyle = design.ground === "light" ? "#111111" : "#ffffff";
            ctx.fillRect(photo.x, photo.y, photo.w, photo.h);
            // Its own backdrop colour, so the picture has no visible frame.
            if (mockupImage) ctx.drawImage(mockupImage, 4, 4, 1, 1, photo.x, photo.y, photo.w, photo.h);
            contain(ctx, mockupImage, photo);
            spots.push({ ...photo, label: `${t("Phóng to")}: ${t("Áo hoàn thiện")}`, action: { type: "zoom", src: design.mockup, ground: design.ground === "light" ? "dark" : "light", label: `${design.id} · ${t("Áo hoàn thiện")}` } });
        }
        const caption = 40 * Math.min(u, 1.3);
        const height = (column.h - 20 * (tiles.length - 1)) / tiles.length;
        tiles.forEach(({ print, side, src }, i) => {
            const y = column.y + i * (height + 20);
            const box = { x: column.x, y, w: column.w, h: height - caption };
            ctx.fillStyle = print.ground === design.ground ? TILE[ground] : PAPER[print.ground];
            ctx.fillRect(box.x, box.y, box.w, box.h);
            contain(ctx, load(src), { x: box.x + 28, y: box.y + 24, w: box.w - 56, h: box.h - 48 });
            const code = print.id === design.id ? "" : `${print.id.slice(design.id.length + 1)} · `;
            pen.mono(`${code}${upper(SIDE_LABEL[side])}`, box.x, y + height - 6, { size: 22, color: ink, track: 0.04 });
            spots.push({ ...box, label: `${t("Phóng to")}: ${print.id} ${t(SIDE_LABEL[side])}`, action: { type: "zoom", src, ground: print.ground, label: `${print.id} · ${t(SIDE_LABEL[side])}` } });
        });

        ctx.fillStyle = ink;
        const lines = design.name.length > 18 ? nameLines(design.name) : [design.name];
        const each = 112 / lines.length;
        lines.forEach((line, i) => pen.stretch(line, { x: 60, y: nameTop + i * each, w: 880, h: each - (lines.length > 1 ? 10 : 0) }));
        pen.mono("PET TRANSFER", 60, base - 26 , { size: 22 });
        pen.mono("VOL. 01", 940, base - 26, { size: 22, align: "right" });

        const chosen = [design, ...(design.variants ?? [])].some(print => print.id === o.picked);
        const cta = { x: 60, y: base, w: 590, h: buttons };
        ctx.fillRect(cta.x, cta.y, cta.w, cta.h);
        ctx.fillStyle = PAPER[ground];
        const text = upper(chosen ? "Đã chọn" : "Chọn mẫu này");
        const size = pen.fitted(text, cta.w - 140, o.single ? 40 : 29, 700);
        pen.label(text, cta.x + 32, cta.y + cta.h / 2, size);
        pen.label(chosen ? "✓" : "↗", cta.x + cta.w - 32, cta.y + cta.h / 2, size * 1.1, 700, "right");
        spots.push({ ...cta, label: `${t(chosen ? "Đã chọn" : "Chọn mẫu này")}: ${design.id} ${design.name}`, action: { type: "select", id: design.id } });

        const zoom = { x: 670, y: base, w: 270, h: buttons };
        ctx.strokeStyle = ctx.fillStyle = ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(zoom.x + 1, zoom.y + 1, zoom.w - 2, zoom.h - 2);
        const zoomText = `${upper("Phóng to")} +`;
        pen.label(zoomText, zoom.x + zoom.w / 2, zoom.y + zoom.h / 2, pen.fitted(zoomText, zoom.w - 40, o.single ? 36 : 26, 700), 700, "center");
        const lead = design.lead ?? "front";
        spots.push({ ...zoom, label: `${t("Phóng to")}: ${design.name}`, action: { type: "zoom", src: design[lead] ?? design.front, ground, label: `${design.id} · ${t(SIDE_LABEL[lead])}` } });
        pen.mono(String(folio(index, o.pages.length)).padStart(3, "0"), 940, 1256, { align: "right" });
    }

    if (page.kind === "colophon") {
        pen.mono("INNOIR® PRINT ARCHIVE", 60, 86);
        pen.mono("END", 940, 86, { align: "right" });
        pen.stretch("INNOIR", { x: 60, y: 130, w: 880, h: 420 });
        const y = pen.paragraph(t("Chưa thấy mẫu hợp với bạn?"), 60, 690, 880, 66, 800, 1.2);
        pen.paragraph(t("Mang thiết kế của bạn tới, tụi mình in giúp."), 60, y + 20, 780, 38, 500, 1.4);
        const button = { x: 60, y: 1050, w: 700, h: o.single ? 128 : 92 };
        ctx.fillRect(button.x, button.y, button.w, button.h);
        ctx.fillStyle = PAPER.light;
        const text = upper("Tự thiết kế áo");
        const size = pen.fitted(text, button.w - 140, o.single ? 40 : 29, 700);
        pen.label(text, button.x + 32, button.y + button.h / 2, size);
        pen.label("↗", button.x + button.w - 32, button.y + button.h / 2, size * 1.1, 700, "right");
        spots.push({ ...button, label: t("Tự thiết kế áo"), action: { type: "own" } });
        pen.mono(String(folio(index, o.pages.length)).padStart(3, "0"), 60, 1256, { color: ink });
    }

    if (page.kind === "back") {
        const logo = load(LOGO);
        contain(ctx, logo, { x: 360, y: 590, w: 280, h: 90 });
        pen.mono("INSIDE THE NOIR", 70, 1200, { size: 21 });
        pen.barcode(740, 1090, 190, 90, 2026);
        pen.mono("INR-PA-01", 930, 1212, { size: 16, align: "right" });
    }

    // Paper: grain everywhere, the fall of light into the binding, and a slightly worn outer edge.
    ctx.fillStyle = ctx.createPattern(grain(), "repeat")!;
    ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    if (!board || page.kind === "endpaper" || page.kind === "inside") {
        const fold = ctx.createLinearGradient(spineLeft ? 0 : PAGE.w, 0, spineLeft ? 130 : PAGE.w - 130, 0);
        fold.addColorStop(0, `rgba(0,0,0,${ground === "light" ? 0.42 : 0.75})`);
        fold.addColorStop(0.3, `rgba(0,0,0,${ground === "light" ? 0.15 : 0.4})`);
        fold.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = fold;
        ctx.fillRect(0, 0, PAGE.w, PAGE.h);
    }
    if (ground === "light") {
        ctx.strokeStyle = "rgba(140,112,66,0.16)";
        ctx.lineWidth = 10;
        ctx.strokeRect(0, 0, PAGE.w, PAGE.h);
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

/** The closed book on the service page uses the same drawing as the real cover. */
export function drawCover(canvas: HTMLCanvasElement, scale: number, onReady: () => void) {
    canvas.width = PAGE.w * scale;
    canvas.height = PAGE.h * scale;
    drawPage(canvas.getContext("2d")!, 0, { pages: [{ kind: "cover" }], scale, single: false, t: text => text, picked: null }, onReady);
}
