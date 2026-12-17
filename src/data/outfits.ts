export type Outfit = {
    id: string;
    /**
     * Transparent background, garment centred. The photo may include a hanger: rows narrower than a tenth
     * of the image (the hook) are cut off, the rack draws its own hanger.
     */
    topImage: string;
    /** Slug in src/data/collections.ts, which owns names and prices. null = not listed there yet. */
    topSlug: string | null;
};

// TODO: the images below are PLACEHOLDERS cut out of public/photo/collections. Replace them with real photos.
export const outfits: Outfit[] = [
    { id: "tshirt-1", topImage: "/photo/outfits/tee-1.webp", topSlug: "tshirt-1" },
    { id: "tshirt-2", topImage: "/photo/outfits/tee-2.webp", topSlug: "tshirt-2" },
];
