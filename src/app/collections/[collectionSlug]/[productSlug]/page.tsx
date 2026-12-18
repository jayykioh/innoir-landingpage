import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import ProductCard from "@/components/collections/ProductCard";
import ProductDetailGallery from "@/components/collections/ProductDetailGallery";
import PurchaseActions from "@/components/collections/PurchaseActions";
import {
    PRODUCT_STATUS_LABEL,
    getCollectionBySlug,
    getProductBySlugs,
    getProductsByCollectionSlug,
    products,
} from "@/data/collections";
import { Price, T } from "@/components/Market";
import { siteConfig } from "@/lib/site";

type ProductPageProps = {
    params: Promise<{ collectionSlug: string; productSlug: string }>;
};

export function generateStaticParams() {
    return products.map(product => ({
        collectionSlug: product.collectionSlug,
        productSlug: product.slug,
    }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
    const { collectionSlug, productSlug } = await params;
    const product = getProductBySlugs(collectionSlug, productSlug);

    if (!product) {
        return {
            title: "Product Not Found | INNOIR Streetwear",
        };
    }

    const title = `${product.name} | INNOIR Streetwear`;

    return {
        title,
        description: product.description,
        alternates: {
            canonical: `/collections/${collectionSlug}/${product.slug}`,
        },
        openGraph: {
            title,
            description: product.description,
            url: `/collections/${collectionSlug}/${product.slug}`,
            siteName: siteConfig.name,
            images: [product.images[0]],
        },
        twitter: {
            card: "summary_large_image",
            title,
            description: product.description,
            images: [product.images[0]],
        },
    };
}

export default async function ProductPage({ params }: ProductPageProps) {
    const { collectionSlug, productSlug } = await params;
    const product = getProductBySlugs(collectionSlug, productSlug);
    const collection = getCollectionBySlug(collectionSlug);

    if (!product || !collection) {
        notFound();
    }

    const relatedProducts = getProductsByCollectionSlug(collection.slug)
        .filter(item => item.id !== product.id)
        .slice(0, 3);

    return (
        <main className="min-h-screen bg-black pb-20 text-white lg:pb-0 selection:bg-white selection:text-black">
            <Header />

            <section className="border-b border-white/10 px-4 pb-16 pt-20 md:px-6 md:pb-24 md:pt-24">
                <div className="mx-auto max-w-[1800px]">
                    <Link
                        href={`/collections/${collection.slug}`}
                        className="mb-4 inline-flex min-h-11 w-fit items-center text-sm text-white/70 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                        <T text="Quay lại" /> {collection.title}
                    </Link>

                    <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
                        <ProductDetailGallery product={product} />

                        <aside className="lg:sticky lg:top-28 lg:self-start">
                            <p className="text-sm text-white/60">
                                {collection.title} {collection.season}
                            </p>
                            <h1 className="mt-2 text-[clamp(1.75rem,3vw,3rem)] font-black uppercase leading-[0.95] tracking-tighter text-white">
                                {product.name}
                            </h1>
                            <p className="mt-4 flex items-baseline gap-4 text-2xl font-semibold text-white">
                                <Price value={product.priceVnd} />
                                <span className="text-sm font-normal text-white/60"><T text={PRODUCT_STATUS_LABEL[product.status]} /></span>
                            </p>

                            <div className="mt-6">
                                <PurchaseActions product={product} />
                            </div>

                            <p className="mt-8 max-w-prose border-t border-white/10 pt-6 text-base leading-7 text-white/80"><T text={product.description} /></p>
                            <ul className="mt-4 list-disc space-y-1 pl-5 text-base leading-7 text-white/70">
                                {product.details.map(detail => (
                                    <li key={detail}><T text={detail} /></li>
                                ))}
                            </ul>
                        </aside>
                    </div>
                </div>
            </section>

            {relatedProducts.length > 0 && (
                <section className="border-b border-white/10 px-4 py-16 md:px-6 md:py-24">
                    <div className="mx-auto max-w-[1800px]">
                        <div className="mb-8 flex items-end justify-between gap-6">
                            <h2 className="text-4xl font-black uppercase tracking-tighter md:text-6xl"><T text="Cùng bộ sưu tập" /></h2>
                            <Link
                                href={`/collections/${collection.slug}`}
                                className="hidden text-sm text-white/70 transition-colors hover:text-white md:block"
                            >
                                <T text="Xem tất cả" />
                            </Link>
                        </div>
                        <div className="grid gap-5 grid-cols-2">
                            {relatedProducts.map(item => (
                                <ProductCard key={item.id} product={item} />
                            ))}
                        </div>
                    </div>
                </section>
            )}

            <Footer />
        </main>
    );
}
