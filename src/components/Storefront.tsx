"use client";

import { T, useMarket } from "@/components/Market";
import { useState } from "react";
import Link from "next/link";
import ProductCard from "@/components/collections/ProductCard";
import { collections, products } from "@/data/collections";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/site";

const FILTERS = [{ slug: "", title: "Tất cả" }, ...collections];

export default function Storefront() {
    const { t } = useMarket();
    const [filter, setFilter] = useState("");
    const visibleProducts = filter ? products.filter(product => product.collectionSlug === filter) : products;

    return (
        <section className="border-grid-b px-4 py-16 md:px-6 md:py-24" id="shop">
            <div className="container mx-auto">
                <div className="mb-8 flex items-end justify-between gap-6">
                    <h2 className="font-sans! text-3xl text-white md:text-5xl"><T text="Gian hàng" /></h2>
                    <Link
                        href={routes.shop}
                        className="flex min-h-11 shrink-0 items-center text-base text-white underline decoration-white/40 underline-offset-4 transition-colors hover:decoration-white"
                    >
                        <T text="Xem tất cả" />
                    </Link>
                </div>

                <div role="group" aria-label={t("Lọc theo bộ sưu tập")} className="mb-6 flex flex-wrap gap-2">
                    {FILTERS.map(({ slug, title }) => (
                        <button
                            key={slug}
                            type="button"
                            aria-pressed={filter === slug}
                            onClick={() => setFilter(slug)}
                            className={cn(
                                "min-h-11 cursor-pointer border px-4 font-mono text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white",
                                filter === slug ? "border-white bg-white text-black" : "border-white/20 text-white hover:border-white",
                            )}
                        >
                            <T text={title} />
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
                    {visibleProducts.map(product => (
                        <ProductCard key={product.id} product={product} />
                    ))}
                </div>
            </div>
        </section>
    );
}
