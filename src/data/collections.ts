export type ProductStatus = "available" | "sold-out" | "coming-soon";

export const PRODUCT_STATUS_LABEL: Record<ProductStatus, string> = {
    available: "Còn hàng",
    "sold-out": "Hết hàng",
    "coming-soon": "Sắp ra mắt",
};

export type ProductSortOption = "newest" | "price-asc" | "price-desc" | "name-asc";

export type CollectionProduct = {
    id: string;
    slug: string;
    collectionSlug: string;
    name: string;
    category: string;
    priceVnd: number;
    images: string[];
    description: string;
    details: string[];
    sizes: string[];
    status: ProductStatus;
    tags: string[];
    createdAt: string;
};

export type Collection = {
    slug: string;
    title: string;
    season: string;
    intro: string;
    heroImage: string;
    lookbookNote: string;
    productIds: string[];
};

export const collections: Collection[] = [
    {
        slug: "apocalypse",
        title: "Apocalypse",
        season: "FW25",
        intro:
            "Apocalypse là dự án đầu tiên của INNOIR, mở đầu ngôn ngữ streetwear local của brand bằng góc nhìn đơn sắc, thô và trực diện.",
        heroImage: "/photo/collections/apocalypse/apocalypse.jpg",
        lookbookNote: "Đợt ra mắt đầu tiên. Số lượng giới hạn. Từ Đà Nẵng, cho những đêm xuống phố.",
        productIds: ["apocalypse-tshirt-1", "apocalypse-tshirt-2", "apocalypse-adu", "apocalypse-all-rapper", "apocalypse-aracbicin", "apocalypse-ctrl-alt", "apocalypse-devil", "apocalypse-devil-claw", "apocalypse-i-love-women", "apocalypse-inner-child", "apocalypse-lamboin", "apocalypse-porsche-black", "apocalypse-street-aim", "apocalypse-dont-look-back", "apocalypse-i-love-danang"],
    },
];

export const products: CollectionProduct[] = [
    {
        id: "apocalypse-tshirt-1",
        slug: "tshirt-1",
        collectionSlug: "apocalypse",
        name: "Apocalypse T-Shirt 01",
        category: "T-Shirt",
        priceVnd: 390000,
        images: [
            "/photo/collections/apocalypse/tshirt1.png",
            "/photo/collections/shop/tshirt-1-back.webp",
            "/photo/collections/apocalypse/tshirt1_mockup.png",
        ],
        description:
            "Áo thun đen oversized mang hình in đầu tiên của Apocalypse, chữ xanh lá nổi trên ảnh trắng đen. Dễ phối nhiều lớp.",
        details: ["Form oversized", "Hình in trắng đen, chữ xanh lá", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "black", "graphic", "first-drop"],
        createdAt: "2026-05-01",
    },
    {
        id: "apocalypse-tshirt-2",
        slug: "tshirt-2",
        collectionSlug: "apocalypse",
        name: "Apocalypse T-Shirt 02",
        category: "T-Shirt",
        priceVnd: 420000,
        images: [
            "/photo/collections/apocalypse/tshirt2.png",
            "/photo/collections/shop/tshirt-2-back.webp",
            "/photo/collections/apocalypse/tshirt2_mockup.png",
        ],
        description:
            "Áo thun trắng in logo INNOIR cùng hình xe. Tương phản đen trắng, hợp với những bộ đồ tối giản.",
        details: ["Form rộng thoải mái", "Hình in đen trên nền trắng", "Số lượng giới hạn, thuộc collection đầu tiên"],
        sizes: ["M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic", "monochrome", "limited"],
        createdAt: "2026-05-02",
    },
    {
        id: "apocalypse-adu",
        slug: "adu",
        collectionSlug: "apocalypse",
        name: "Á Đù Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/adu-front.webp", "/photo/collections/shop/adu-back.webp"],
        description: "Áo thun trắng in chữ Á ĐÙ đỏ phía trước, mặt sau in nhỏ Inside the Noir.",
        details: ["Mặt trước: chữ Á ĐÙ đỏ", "Mặt sau: Inside the Noir", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-all-rapper",
        slug: "all-rapper",
        collectionSlug: "apocalypse",
        name: "All Rapper Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/all-rapper-front.webp", "/photo/collections/shop/all-rapper-back.webp"],
        description: "Áo thun nâu, mặt trước logo INNOIR nhỏ, mặt sau là collage rapper của Apocalypse.",
        details: ["Mặt trước: logo INNOIR", "Mặt sau: collage rapper", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "black", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-aracbicin",
        slug: "aracbicin",
        collectionSlug: "apocalypse",
        name: "Aracbicin Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/aracbicin-front.webp", "/photo/collections/shop/aracbicin-back.webp"],
        description: "Áo thun trắng in băng xanh INNOIR Worldwide, mặt sau in toạ độ Đà Nẵng.",
        details: ["Mặt trước: băng xanh INNOIR", "Mặt sau: toạ độ Đà Nẵng", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-ctrl-alt",
        slug: "ctrl-alt",
        collectionSlug: "apocalypse",
        name: "Ctrl + Alt Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/ctrl-alt-front.webp", "/photo/collections/shop/ctrl-alt-back.webp"],
        description: "Áo thun trắng in hình CTRL + ALT + DELETE ME phía trước, mặt sau trơn.",
        details: ["Mặt trước: CTRL + ALT + DELETE ME", "Mặt sau trơn", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-devil",
        slug: "devil",
        collectionSlug: "apocalypse",
        name: "Devil Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/devil-front.webp", "/photo/collections/shop/devil-back.webp"],
        description: "Áo thun đen in INNOIR đỏ phía trước, mặt sau là hình quỷ xương lớn.",
        details: ["Mặt trước: INNOIR đỏ", "Mặt sau: hình quỷ xương", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "black", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-devil-claw",
        slug: "devil-claw",
        collectionSlug: "apocalypse",
        name: "Devil Claw Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/devil-claw-front.webp", "/photo/collections/shop/devil-claw-back.webp"],
        description: "Áo thun đen in INNOIR đỏ phía trước, mặt sau là vết cào đỏ.",
        details: ["Mặt trước: INNOIR đỏ", "Mặt sau: vết cào đỏ", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "black", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-i-love-women",
        slug: "i-love-women",
        collectionSlug: "apocalypse",
        name: "I Love Women Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/i-love-women-front.webp", "/photo/collections/shop/i-love-women-back.webp"],
        description: "Áo thun trắng in I ♥ WOMEN phía trước, mặt sau in chữ GirlfriEND, DrinKING.",
        details: ["Mặt trước: I ♥ WOMEN", "Mặt sau: GirlfriEND / DrinKING", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-inner-child",
        slug: "inner-child",
        collectionSlug: "apocalypse",
        name: "Inner Child Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/inner-child-front.webp", "/photo/collections/shop/inner-child-back.webp"],
        description: "Áo thun đen in who is your inner child phía trước, mặt sau trơn.",
        details: ["Mặt trước: who is your inner child?", "Mặt sau trơn", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "black", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-lamboin",
        slug: "lamboin",
        collectionSlug: "apocalypse",
        name: "Lamboin Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/lamboin-front.webp", "/photo/collections/shop/lamboin-back.webp"],
        description: "Áo thun trắng in hình xe và chữ INNOIR phía trước, mặt sau in chữ ký Chnoir.",
        details: ["Mặt trước: hình xe", "Mặt sau: chữ ký Chnoir", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-porsche-black",
        slug: "porsche-black",
        collectionSlug: "apocalypse",
        name: "Porsche Tee Black",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/porsche-black-front.webp", "/photo/collections/shop/porsche-black-back.webp"],
        description: "Bản đen của áo Porsche, in INNOIR cùng hình xe phía trước, mặt sau trơn.",
        details: ["Mặt trước: INNOIR và hình xe", "Mặt sau trơn", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "black", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-street-aim",
        slug: "street-aim",
        collectionSlug: "apocalypse",
        name: "Street Aim Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/street-aim-front.webp", "/photo/collections/shop/street-aim-back.webp"],
        description: "Áo thun trắng in STREETWEAR cùng chân dung tâm ngắm phía trước, mặt sau trơn.",
        details: ["Mặt trước: STREETWEAR tâm ngắm", "Mặt sau trơn", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-dont-look-back",
        slug: "dont-look-back",
        collectionSlug: "apocalypse",
        name: "Don't Look Back In Anger Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/dont-look-back-front.webp", "/photo/collections/shop/dont-look-back-back.webp"],
        description: "Áo thun đen in đôi mắt và chữ don't look back in anger phía trước, mặt sau logo INNOIR.",
        details: ["Mặt trước: đôi mắt", "Mặt sau: logo INNOIR", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "black", "graphic"],
        createdAt: "2026-12-18",
    },
    {
        id: "apocalypse-i-love-danang",
        slug: "i-love-danang",
        collectionSlug: "apocalypse",
        name: "I Love Da Nang Tee",
        category: "T-Shirt",
        priceVnd: 390000,
        images: ["/photo/collections/shop/i-love-danang-front.webp", "/photo/collections/shop/i-love-danang-back.webp"],
        description: "Áo thun trắng in I Da Nang cùng cô gái đội mũ INNOIR phía trước, mặt sau trơn.",
        details: ["Mặt trước: I Da Nang", "Mặt sau trơn", "Thiết kế tại Đà Nẵng"],
        sizes: ["S", "M", "L", "XL"],
        status: "available",
        tags: ["tee", "white", "graphic"],
        createdAt: "2026-12-18",
    },
];

export function getCollectionBySlug(slug: string): Collection | undefined {
    return collections.find(collection => collection.slug === slug);
}

export function getProductsByCollectionSlug(collectionSlug: string): CollectionProduct[] {
    return products.filter(product => product.collectionSlug === collectionSlug);
}

export function getProductBySlugs(collectionSlug: string, productSlug: string): CollectionProduct | undefined {
    return products.find(product => product.collectionSlug === collectionSlug && product.slug === productSlug);
}

export function searchAndSortProducts(
    productList: CollectionProduct[],
    query: string,
    sort: ProductSortOption,
    translate: (text: string) => string = text => text,
): CollectionProduct[] {
    const normalizedQuery = query.trim().toLowerCase();
    const filteredProducts = normalizedQuery
        ? productList.filter(product => {
              const searchableText = [product.name, product.category, translate(product.description), ...product.tags]
                  .join(" ")
                  .toLowerCase();

              return searchableText.includes(normalizedQuery);
          })
        : productList;

    return [...filteredProducts].sort((a, b) => {
        if (sort === "price-asc") return a.priceVnd - b.priceVnd;
        if (sort === "price-desc") return b.priceVnd - a.priceVnd;
        if (sort === "name-asc") return a.name.localeCompare(b.name);

        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
}

export function isProductSortOption(value: string): value is ProductSortOption {
    return ["newest", "price-asc", "price-desc", "name-asc"].includes(value);
}
