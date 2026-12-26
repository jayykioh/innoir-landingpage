// Editable business rules for the custom printing service (/service/customize).
// Everything here is a starting example: INNOIR must confirm garments, colours, print areas and prices before launch.
import type { Rect, Transform } from "@/lib/printing/geometry";

export type Side = "front" | "back";

/** Preview coordinates: every garment is drawn in a 1000 × 1200 box. */
export const VIEWBOX = { w: 1000, h: 1200 } as const;

export type Placement = {
    id: string;
    label: string;
    side: Side;
    /** Only placements the print equipment supports should be enabled. */
    enabled: boolean;
    /** Printable area in preview coordinates. */
    area: Rect & {
        /** Real printable width in cm. Leave undefined until measured: no cm or DPI is shown without it. */
        widthCm?: number;
    };
    initial: Transform;
};

export const placements: Placement[] = [
    { id: "front-center", label: "Giữa ngực trước", side: "front", enabled: true, area: { x: 310, y: 290, w: 380, h: 470 }, initial: { x: 0.5, y: 0.4, s: 0.8, r: 0 } },
    { id: "left-chest", label: "Ngực trái", side: "front", enabled: true, area: { x: 575, y: 280, w: 130, h: 130 }, initial: { x: 0.5, y: 0.5, s: 0.9, r: 0 } },
    // Custom placement waits for INNOIR to confirm the largest area its equipment can print.
    { id: "front-custom", label: "Tùy chọn mặt trước", side: "front", enabled: false, area: { x: 250, y: 240, w: 500, h: 760 }, initial: { x: 0.5, y: 0.35, s: 0.7, r: 0 } },
    { id: "back-center", label: "Giữa lưng", side: "back", enabled: true, area: { x: 290, y: 230, w: 420, h: 580 }, initial: { x: 0.5, y: 0.4, s: 0.85, r: 0 } },
];

export type GarmentColor = { id: string; label: string; hex: string };

export type Garment = {
    id: string;
    label: string;
    /** Shown only when confirmed by INNOIR (fabric, weight, fit…). */
    description?: string;
    colors: GarmentColor[];
    sizes: readonly string[];
    /** Placeholder silhouette per side, used until a mockup photo is supplied. */
    shape: Record<Side, string>;
    /** Optional mockup photos per colour id, e.g. { black: { front: "/service/mockups/black-front.webp" } }. Drawn in the 1000 × 1200 box. */
    mockups?: Record<string, Partial<Record<Side, string>>>;
};

const BLACK = { id: "black", label: "Đen", hex: "#1a1a1a" };
const WHITE = { id: "white", label: "Trắng", hex: "#ededed" };
const SIZES = ["S", "M", "L", "XL", "XXL"] as const;

const regularBody = "L800 1150 L200 1150 L200 400 L150 470 L20 400 L150 150 Z";
const oversizedBody = "L840 1170 L160 1170 L160 470 L110 560 L10 470 L130 150 Z";

export const garments: Garment[] = [
    {
        id: "basic",
        label: "Áo thun basic",
        colors: [BLACK, WHITE],
        sizes: SIZES,
        shape: {
            front: `M380 90 Q500 200 620 90 L850 150 L980 400 L850 470 L800 400 ${regularBody}`,
            back: `M380 90 Q500 130 620 90 L850 150 L980 400 L850 470 L800 400 ${regularBody}`,
        },
    },
    {
        id: "oversized",
        label: "Áo thun oversized",
        colors: [BLACK, WHITE],
        sizes: SIZES,
        shape: {
            front: `M380 90 Q500 210 620 90 L870 150 L990 470 L890 560 L840 470 ${oversizedBody}`,
            back: `M380 90 Q500 135 620 90 L870 150 L990 470 L890 560 L840 470 ${oversizedBody}`,
        },
    },
    {
        id: "own",
        label: "Áo của bạn",
        description: "Bạn mang áo đến shop. INNOIR sẽ kiểm tra chất liệu trước khi nhận in.",
        colors: [BLACK, WHITE, { id: "other", label: "Màu khác", hex: "#6b6b6b" }],
        sizes: SIZES,
        shape: {
            front: `M380 90 Q500 200 620 90 L850 150 L980 400 L850 470 L800 400 ${regularBody}`,
            back: `M380 90 Q500 130 620 90 L850 150 L980 400 L850 470 L800 400 ${regularBody}`,
        },
    },
];

export const upload = {
    accept: ["image/png", "image/jpeg", "image/webp"] as const,
    /** Technical limits for the browser preview, not business rules. */
    maxBytes: 20 * 1024 * 1024,
    maxPixels: 100_000_000,
    /** Below this effective DPI a low-resolution warning shows (needs placement widthCm). */
    minDpi: 150,
};

/** Input sanity cap per size; replace with the confirmed order limit when there is one. */
export const MAX_PER_SIZE = 999;

export type PriceRange = { min: number; max: number };

/** Prices per shirt in whole VND. null shows "Liên hệ báo giá". */
export const pricing: {
    /** Printing the customer's own design on an INNOIR blank. */
    custom: PriceRange & { garmentIds: string[] };
    /** Ready-made pet designs from the shop catalogue: price to be confirmed. */
    pet: PriceRange | null;
} = {
    custom: { min: 450_000, max: 550_000, garmentIds: ["basic", "oversized"] },
    pet: null,
};

export const policy = {
    leadTime: "Thời gian in 2–3 ngày kể từ khi shop xác nhận thiết kế.",
    rush: "Cần lấy gấp hơn? Shop nhận in gấp với phụ thu, báo cụ thể khi xác nhận đơn.",
};

/** Paper or tee colour the artwork reads on: dark for white lettering, light for black lettering. */
export type Ground = "light" | "dark";

/** One printable version. Paths are web previews made by `npm run catalog`; the masters stay with INNOIR. */
export type Print = {
    /** Code the customer sends to the shop. */
    id: string;
    ground: Ground;
    front: string;
    back?: string;
    /** Picture of the finished tee. Shown in the catalogue, never offered as artwork. */
    mockup?: string;
};

export type PetDesign = Print & {
    name: string;
    collection: string;
    variants?: Print[];
};

/** A single artwork the shop prints on a tee. Its name is its code. */
export type Detail = {
    name: string;
    url: string;
    ground: Ground;
    /** Paper colours of its spread in the book: the poster, the page with the tee, and the type on that page. */
    look: { poster: string; page: string; ink: string };
    /** The file holds a white version above a black one; the white tee gets the black one. */
    pair?: boolean;
};

const art = (file: string) => `/printing/catalog/${file}.webp`;

/** Tees sold in the shop. Their prints are offered in the editor, not in the book. */
export const petDesigns: PetDesign[] = [
    { id: "PET-001", name: "ADU", collection: "INNOIR", ground: "light", front: art("pet-001-front"), back: art("pet-001-back"), mockup: art("pet-001-mockup") },
    { id: "PET-002", name: "ALL RAPPER", collection: "INNOIR", ground: "dark", front: art("pet-002-front"), back: art("pet-002-back"), mockup: art("pet-002-mockup") },
    { id: "PET-003", name: "ARACBICIN", collection: "INNOIR", ground: "light", front: art("pet-003-front"), mockup: art("pet-003-mockup") },
    { id: "PET-004", name: "CTRL + ALT", collection: "INNOIR", ground: "light", front: art("pet-004-front"), mockup: art("pet-004-mockup") },
    {
        id: "PET-005", name: "DEVIL", collection: "INNOIR", ground: "dark", front: art("pet-005-front"), mockup: art("pet-005-mockup"),
        variants: [{ id: "PET-005-B", ground: "dark", front: art("pet-005-b-front"), back: art("pet-005-b-back"), mockup: art("pet-005-b-mockup") }],
    },
    { id: "PET-006", name: "DON'T LOOK BACK IN ANGER", collection: "INNOIR", ground: "dark", front: art("pet-006-front"), back: art("pet-006-back"), mockup: art("pet-006-mockup") },
    { id: "PET-007", name: "HAVE FUN INNOIR", collection: "INNOIR", ground: "light", front: art("pet-007-front"), back: art("pet-007-back"), mockup: art("pet-007-mockup") },
    { id: "PET-008", name: "I LOVE DANANG", collection: "INNOIR", ground: "light", front: art("pet-008-front"), mockup: art("pet-008-mockup") },
    { id: "PET-009", name: "I LOVE WOMEN", collection: "INNOIR", ground: "light", front: art("pet-009-front"), back: art("pet-009-back"), mockup: art("pet-009-mockup") },
    { id: "PET-010", name: "INNER CHILD", collection: "INNOIR", ground: "dark", front: art("pet-010-front"), mockup: art("pet-010-mockup") },
    { id: "PET-011", name: "INNOIR MOTION", collection: "INNOIR", ground: "light", front: art("pet-011-front"), back: art("pet-011-back"), mockup: art("pet-011-mockup") },
    { id: "PET-012", name: "LAMBOIN", collection: "INNOIR", ground: "light", front: art("pet-012-front"), back: art("pet-012-back"), mockup: art("pet-012-mockup") },
    {
        id: "PET-013", name: "PORSCHE", collection: "INNOIR", ground: "dark", front: art("pet-013-front"), mockup: art("pet-013-mockup"),
        variants: [{ id: "PET-013-B", ground: "light", front: art("pet-013-b-front"), mockup: art("pet-013-b-mockup") }],
    },
    { id: "PET-014", name: "SKELETON", collection: "INNOIR", ground: "dark", front: art("pet-014-front"), back: art("pet-014-back"), mockup: art("pet-014-mockup") },
    { id: "PET-015", name: "STREET AIM", collection: "INNOIR", ground: "light", front: art("pet-015-front"), mockup: art("pet-015-mockup") },
];

/** The book, in page order. Each artwork fills one spread. */
export const details: Detail[] = [
    { name: "999 INNOIR STUDIO", url: art("999-innoir-studio"), ground: "light", look: { poster: "#f4efe2", page: "#2340e0", ink: "#ffffff" } },
    { name: "APOCALYPSE INNOIR WORLDWIDE", url: art("apocalypse-innoir-worldwide"), ground: "light", look: { poster: "#d9d4ca", page: "#6b6560", ink: "#ffffff" } },
    { name: "APOCALYPSE ORANGE", url: art("apocalypse-orange"), ground: "light", look: { poster: "#f7e3c4", page: "#ff6a13", ink: "#1a0d05" } },
    { name: "ASTRO BADGE", url: art("astro-badge"), ground: "light", look: { poster: "#ffd9d2", page: "#e01b24", ink: "#ffffff" } },
    { name: "ASTRO FLYING", url: art("astro-flying"), ground: "light", look: { poster: "#a9d8f0", page: "#1c7fc4", ink: "#ffffff" } },
    { name: "ASTRO OUTLINE", url: art("astro-outline"), ground: "dark", look: { poster: "#1b1b1b", page: "#f5c518", ink: "#161616" } },
    { name: "DREAM", url: art("dream"), ground: "dark", look: { poster: "#3a2a6b", page: "#b9a7ec", ink: "#241650" } },
    { name: "FLAME", url: art("flame"), ground: "light", look: { poster: "#f2b705", page: "#c81d11", ink: "#ffd23f" } },
    { name: "I AM ART", url: art("i-am-art"), ground: "light", look: { poster: "#e9b8c6", page: "#b03a63", ink: "#ffffff" } },
    { name: "IN FAM NO 2005", url: art("in-fam-no-2005"), ground: "light", pair: true, look: { poster: "#8f9a6b", page: "#4e5a34", ink: "#f1eedc" } },
    { name: "IN FAM NO 2026", url: art("in-fam-no-2026"), ground: "light", pair: true, look: { poster: "#b08d57", page: "#7a5a2c", ink: "#fff5df" } },
    { name: "INDECISIVE", url: art("indecisive"), ground: "light", look: { poster: "#d7e5dc", page: "#1f6b4a", ink: "#ffffff" } },
    { name: "INNER NOIR ASTRO LOCKUP", url: art("inner-noir-astro-lockup"), ground: "dark", look: { poster: "#0e2a47", page: "#6ea8d8", ink: "#0e2a47" } },
    { name: "INNER NOIR BLACK YELLOW", url: art("inner-noir-black-yellow"), ground: "light", look: { poster: "#e8dcc0", page: "#7b1e2b", ink: "#f7c52b" } },
    { name: "INNER NOIR YELLOW OUTLINE", url: art("inner-noir-yellow-outline"), ground: "dark", look: { poster: "#123524", page: "#cfd9b8", ink: "#123524" } },
    { name: "INNOIR CHAIN BLUE", url: art("innoir-chain-blue"), ground: "light", look: { poster: "#dfe9f7", page: "#0a59b3", ink: "#ffffff" } },
    { name: "INNOIR CHAIN COLOR", url: art("innoir-chain-color"), ground: "light", look: { poster: "#efe6d5", page: "#3f6f7d", ink: "#ffffff" } },
    { name: "INNOIR CHAIN COLOR GREEN", url: art("innoir-chain-color-green"), ground: "light", look: { poster: "#d5ecd9", page: "#12804a", ink: "#ffffff" } },
    { name: "INNOIR COLLAGE", url: art("innoir-collage"), ground: "light", look: { poster: "#c9b79c", page: "#b5892b", ink: "#1a1208" } },
    { name: "INNOIR DA NANG", url: art("innoir-da-nang"), ground: "dark", look: { poster: "#160808", page: "#f0b9a8", ink: "#7a0d12" } },
    { name: "INNOIR FIGHTERS", url: art("innoir-fighters"), ground: "light", look: { poster: "#ffe08a", page: "#c8102e", ink: "#ffd400" } },
    { name: "INNOIR SMALL BLACK", url: art("innoir-small-black"), ground: "light", look: { poster: "#e4e4e2", page: "#8c8f94", ink: "#111111" } },
    { name: "INNOIR WIDE WHITE", url: art("innoir-wide-white"), ground: "dark", look: { poster: "#2f3e9e", page: "#b8c0ee", ink: "#1d2870" } },
    { name: "INNOIR WORLDWIDE BLACK", url: art("innoir-worldwide-black"), ground: "light", look: { poster: "#cdb4e6", page: "#6d3fa0", ink: "#ffffff" } },
    { name: "INNOIR WORLDWIDE WHITE", url: art("innoir-worldwide-white"), ground: "dark", look: { poster: "#5c0f1c", page: "#e7b6bd", ink: "#5c0f1c" } },
];

/** Small preview of a catalogue picture. */
export const thumb = (src: string) => src.replace(".webp", "-sm.webp");

export type PickSide = Side | "both";
/** What the customer chose: a print code and which of its sides. */
export type Pick = { id: string; side: PickSide };

/** The print with this code, or undefined for an unknown one. Codes arrive from the address bar. */
export function findPrint(id: string): (Print & { name: string }) | undefined {
    for (const design of petDesigns) {
        const print = [design, ...(design.variants ?? [])].find(item => item.id === id);
        if (print) return { ...print, name: design.name };
    }
    const detail = details.find(item => item.name === id);
    if (detail) return { id, name: id, ground: detail.ground, front: detail.url };
}
