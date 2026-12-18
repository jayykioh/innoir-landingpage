"use client";

import { T, useMarket } from "@/components/Market";
import { ChangeEvent, startTransition, useDeferredValue, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { CollectionProduct, ProductSortOption } from "@/data/collections";
import { isProductSortOption, searchAndSortProducts } from "@/data/collections";
import ProductCard from "./ProductCard";

type CollectionProductBrowserProps = {
    products: CollectionProduct[];
};

const SORT_OPTIONS: { value: ProductSortOption; label: string }[] = [
    { value: "newest", label: "Mới nhất" },
    { value: "price-asc", label: "Giá thấp đến cao" },
    { value: "price-desc", label: "Giá cao đến thấp" },
    { value: "name-asc", label: "A-Z" },
];

export default function CollectionProductBrowser({ products }: CollectionProductBrowserProps) {
    const router = useRouter();
    const pathname = usePathname();
    const { t } = useMarket();
    const searchParams = useSearchParams();
    const [query, setQuery] = useState(searchParams.get("q") ?? "");
    const deferredQuery = useDeferredValue(query);
    const rawSort = searchParams.get("sort") ?? "newest";
    const sort = isProductSortOption(rawSort) ? rawSort : "newest";

    const visibleProducts = searchAndSortProducts(products, deferredQuery, sort, t);

    const replaceQuery = (nextValues: { q?: string; sort?: string }) => {
        const params = new URLSearchParams(searchParams.toString());

        Object.entries(nextValues).forEach(([key, value]) => {
            if (!value || value === "newest") {
                params.delete(key);
                return;
            }

            params.set(key, value);
        });

        const queryString = params.toString();
        router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
    };

    const handleSearchChange = (event: ChangeEvent<HTMLInputElement>) => {
        const nextQuery = event.target.value;
        setQuery(nextQuery);
        startTransition(() => replaceQuery({ q: nextQuery }));
    };

    const handleSortChange = (event: ChangeEvent<HTMLSelectElement>) => {
        startTransition(() => replaceQuery({ sort: event.target.value }));
    };

    return (
        <section className="border-b border-white/10 bg-black px-4 py-10 text-white md:px-6 md:py-24">
            <div className="mx-auto max-w-[1800px]">
                <div className="grid gap-6 border-y border-white/10 py-5 lg:grid-cols-[1fr_auto_auto] lg:items-end">
                    <div>
                        <h2 className="sr-only"><T text="Danh sách sản phẩm" /></h2>
                        <p className="text-base text-white/60" aria-live="polite">{visibleProducts.length} <T text="sản phẩm" /></p>
                    </div>

                    <label className="grid gap-2 text-sm text-white/70">
                        <T text="Tìm kiếm" />
                        <input
                            value={query}
                            onChange={handleSearchChange}
                            placeholder={t("Tên áo, kiểu áo...")}
                            className="min-h-12 w-full border border-white/15 bg-white/[0.03] px-4 font-sans text-base normal-case tracking-normal text-white outline-none transition-colors placeholder:text-white/25 focus:border-white lg:w-80"
                        />
                    </label>

                    <label className="grid gap-2 text-sm text-white/70">
                        <T text="Sắp xếp" />
                        <select
                            value={sort}
                            onChange={handleSortChange}
                            className="min-h-12 w-full cursor-pointer border border-white/15 bg-black px-4 font-sans text-base normal-case tracking-normal text-white outline-none transition-colors focus:border-white lg:w-48"
                        >
                            {SORT_OPTIONS.map(option => (
                                <option key={option.value} value={option.value}>
                                    {t(option.label)}
                                </option>
                            ))}
                        </select>
                    </label>
                </div>

                {visibleProducts.length > 0 ? (
                    <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 lg:grid-cols-5">
                        {visibleProducts.map((product, index) => (
                            <ProductCard key={product.id} product={product} priority={index < 2} />
                        ))}
                    </div>
                ) : (
                    <div className="mt-8 border border-white/10 bg-white/[0.02] p-10 text-center">
                        <p className="text-2xl font-bold text-white"><T text="Không tìm thấy sản phẩm" /></p>
                        <p className="mt-3 text-white/50"><T text="Thử từ khóa khác hoặc xóa ô tìm kiếm." /></p>
                    </div>
                )}
            </div>
        </section>
    );
}
