// The design file a customer saves for the shop, and its way back into the editor.
import { details, garments, MAX_PER_SIZE, petDesigns, placements, type Side } from "../../data/printing.ts";
import type { Transform } from "./geometry.ts";

export type SavedPrint = { name: string; side: Side; placement: string; transform: Transform; flipX?: true; flipY?: true; /** Path in the print library, or the customer's own file as a data URL. */ art: string };
export type Design = { garment: string; color: string; sizes: Record<string, number>; prints: SavedPrint[] };

const library = new Set([...details.map(item => item.url), ...petDesigns.flatMap(item => [item, ...(item.variants ?? [])]).flatMap(item => [item.front, item.back])]);

/** INNOIR-FIRST PRINT-SECOND PRINT: each print once, without what a file name cannot hold. */
export function fileName(prints: { name: string }[]) {
    const names = prints.map(({ name }) => name.normalize("NFC").replace(/\.(png|jpe?g|webp)$/i, "").replace(/[\\/:*?"<>|\p{Cc}]+/gu, " ").replace(/\s+/g, " ").trim().toUpperCase());
    return ["INNOIR", ...new Set(names.filter(Boolean))].join("-").slice(0, 120).replace(/[\s.-]+$/, "");
}

/** The design in a file, or null when it is not one of ours. The file comes from outside: nothing in it is trusted. */
export function readDesign(text: string): Design | null {
    try {
        const file = JSON.parse(text);
        const garment = garments.find(item => item.id === file.garment)!;
        if (file.innoir !== 1 || !garment.colors.some(item => item.id === file.color)) return null;
        const sizes = Object.fromEntries(garment.sizes.filter(size => Number.isFinite(file.sizes?.[size]))
            .map(size => [size, Math.min(Math.max(Math.trunc(file.sizes[size]), 0), MAX_PER_SIZE)]));
        const prints = (file.prints as SavedPrint[]).map(({ name, side, placement, transform: { x, y, s, r }, flipX, flipY, art }) => {
            if (!placements.some(item => item.id === placement && item.side === side) || ![x, y, s, r].every(Number.isFinite)) throw new Error("placement");
            if (!library.has(art) && !/^data:image\/(png|jpeg|webp);base64,/.test(art)) throw new Error("art");
            return { name: String(name).slice(0, 200), side, placement, transform: { x, y, s, r }, ...(flipX === true && { flipX }), ...(flipY === true && { flipY }), art };
        });
        return { garment: garment.id, color: file.color, sizes, prints };
    } catch {
        return null;
    }
}
