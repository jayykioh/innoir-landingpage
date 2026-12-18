import { T } from "@/components/Market";
import type { Metadata } from "next";
import { Suspense } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CollectionProductBrowser from "@/components/collections/CollectionProductBrowser";
import { products } from "@/data/collections";
import { routes, siteConfig } from "@/lib/site";

const title = "Shop | INNOIR Streetwear";
const description = "Mua áo thun và đồ streetwear INNOIR, thiết kế tại Đà Nẵng. Xem giá, chọn size và đặt trực tiếp với shop.";

export const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: routes.shop },
    openGraph: {
        title,
        description,
        url: routes.shop,
        siteName: siteConfig.name,
        images: [products[0].images[0]],
    },
};

export default function ShopPage() {
    return (
        <main className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
            <Header />
            <div className="px-4 pt-28 md:px-6 md:pt-36">
                <h1 className="mx-auto max-w-[1800px] text-5xl md:text-7xl"><T text="Gian hàng" /></h1>
            </div>
            <Suspense fallback={<div className="px-4 py-16 md:px-6"><T text="Đang tải sản phẩm..." /></div>}>
                <CollectionProductBrowser products={products} />
            </Suspense>
            <Footer />
        </main>
    );
}
