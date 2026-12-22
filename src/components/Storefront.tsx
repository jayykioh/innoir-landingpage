"use client";

import { useState } from "react";
import { T } from "@/components/Market";
import ProductCard from "@/components/collections/ProductCard";
import { collections, products } from "@/data/collections";

const PAGE = 10;

const TABS = [
    { label: "Tất cả", collection: null as string | null },
    ...collections.map(c => ({ label: `COLLECTION ${c.title.toUpperCase()}`, collection: c.slug as string | null })),
];

export default function Storefront() {
    const [tab, setTab] = useState<string | null>(null);
    const [shown, setShown] = useState(PAGE);
    const visible = tab ? products.filter(product => product.collectionSlug === tab) : products;

    return (
        <section id="shop" className="border-grid-b px-4 pb-14 pt-16 md:px-[3vw] md:pb-20 md:pt-20">
            <div className="mx-auto max-w-[1800px]">
                <div className="mb-8 flex flex-wrap items-center justify-between gap-x-10 gap-y-3 md:mb-12">
                    <h2 className="font-sans! text-3xl font-bold tracking-tight md:text-4xl">
                        <T text="Hàng mới" />
                    </h2>
                    <div className="flex flex-wrap gap-x-8 gap-y-1 md:gap-x-12" role="group">
                        {TABS.map(({ label, collection }) => (
                            <button
                                key={label}
                                type="button"
                                aria-pressed={tab === collection}
                                onClick={() => { setTab(collection); setShown(PAGE); }}
                                className={`min-h-11 cursor-pointer text-lg transition-colors md:text-2xl ${tab === collection ? "text-white" : "text-white/45 hover:text-white/80"}`}
                            >
                                <T text={label} />
                            </button>
                        ))}
                    </div>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-5">
                    {visible.slice(0, shown).map(product => <ProductCard key={product.id} product={product} />)}
                </div>
                {visible.length > shown && (
                    <div className="mt-12 flex justify-center">
                        <button
                            type="button"
                            onClick={() => setShown(shown + PAGE)}
                            className="min-h-12 cursor-pointer border border-white/40 px-10 font-mono text-sm tracking-widest uppercase transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                        >
                            <T text="Xem thêm sản phẩm" />
                        </button>
                    </div>
                )}
            </div>
        </section>
    );
}
