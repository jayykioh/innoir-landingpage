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
    { id: "adu", topImage: "/photo/collections/shop/adu-front.webp", topSlug: "adu" },
    { id: "all-rapper", topImage: "/photo/collections/shop/all-rapper-front.webp", topSlug: "all-rapper" },
    { id: "aracbicin", topImage: "/photo/collections/shop/aracbicin-front.webp", topSlug: "aracbicin" },
    { id: "ctrl-alt", topImage: "/photo/collections/shop/ctrl-alt-front.webp", topSlug: "ctrl-alt" },
    { id: "devil", topImage: "/photo/collections/shop/devil-front.webp", topSlug: "devil" },
    { id: "devil-claw", topImage: "/photo/collections/shop/devil-claw-front.webp", topSlug: "devil-claw" },
    { id: "i-love-women", topImage: "/photo/collections/shop/i-love-women-front.webp", topSlug: "i-love-women" },
    { id: "inner-child", topImage: "/photo/collections/shop/inner-child-front.webp", topSlug: "inner-child" },
    { id: "lamboin", topImage: "/photo/collections/shop/lamboin-front.webp", topSlug: "lamboin" },
    { id: "porsche-black", topImage: "/photo/collections/shop/porsche-black-front.webp", topSlug: "porsche-black" },
    { id: "street-aim", topImage: "/photo/collections/shop/street-aim-front.webp", topSlug: "street-aim" },
    { id: "dont-look-back", topImage: "/photo/collections/shop/dont-look-back-front.webp", topSlug: "dont-look-back" },
    { id: "i-love-danang", topImage: "/photo/collections/shop/i-love-danang-front.webp", topSlug: "i-love-danang" },
];
