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
        colors: [BLACK, WHITE, { id: "other", label: "Màu khác (ghi trong phần ghi chú)", hex: "#6b6b6b" }],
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

/**
 * Ready-made pet designs available at the shop. Add images under public/service/pets/, e.g.
 * { id: "corgi", name: "Corgi", image: "/service/pets/corgi.png" }. Transparent PNG works best.
 */
export const petDesigns: { id: string; name: string; image: string }[] = [];
