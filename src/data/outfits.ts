export type Outfit = {
    id: string;
    /** Tightly cropped front mockup with transparent background. */
    topImage: string;
    /** Slug in src/data/collections.ts, which owns names and prices. null = not listed there yet. */
    topSlug: string | null;
};

export const outfits: Outfit[] = [
    { id: "tshirt-1", topImage: "/photo/outfits/tee-1.webp", topSlug: "tshirt-1" },
    { id: "tshirt-2", topImage: "/photo/outfits/tee-2.webp", topSlug: "tshirt-2" },
];
