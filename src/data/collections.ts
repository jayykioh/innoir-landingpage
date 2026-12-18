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
        productIds: ["apocalypse-tshirt-1", "apocalypse-tshirt-2"],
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
            "/photo/collections/apocalypse/tshirt2_mockup.png",
        ],
        description:
            "Áo thun trắng in logo INNOIR cùng hình xe. Tương phản đen trắng, hợp với những bộ đồ tối giản.",
        details: ["Form rộng thoải mái", "Hình in đen trên nền trắng", "Số lượng giới hạn, thuộc collection đầu tiên"],
        sizes: ["M", "L", "XL"],
        status: "available",
        tags: ["tee", "graphic", "monochrome", "limited"],
        createdAt: "2026-05-02",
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
