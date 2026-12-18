"use client";

import { useMarket } from "@/components/Market";
import { useState } from "react";
import Image from "next/image";
import type { CollectionProduct } from "@/data/collections";

type ProductDetailGalleryProps = {
    product: CollectionProduct;
};

export default function ProductDetailGallery({ product }: ProductDetailGalleryProps) {
    const { t } = useMarket();
    const [activeImage, setActiveImage] = useState(product.images[0]);
    const activeImageIndex = product.images.indexOf(activeImage);

    return (
        <div className="grid gap-4 lg:grid-cols-[88px_minmax(0,1fr)] lg:items-start">
            <div className="order-2 flex gap-3 overflow-x-auto pb-1 lg:order-1 lg:flex-col lg:overflow-visible lg:pb-0">
                {product.images.map((image, index) => {
                    const isActive = image === activeImage;

                    return (
                        <button
                            key={image}
                            type="button"
                            onClick={() => setActiveImage(image)}
                            onMouseEnter={() => setActiveImage(image)}
                            className={`group relative h-20 w-20 shrink-0 overflow-hidden border bg-zinc-950 transition-colors duration-300 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white lg:h-[88px] lg:w-[88px] ${
                                isActive ? "border-white" : "border-white/15 hover:border-white/60"
                            }`}
                            aria-label={`${t("Xem ảnh")} ${index + 1} · ${product.name}`}
                            aria-pressed={isActive}
                        >
                            <Image
                                src={image}
                                alt=""
                                fill
                                sizes="88px"
                                className="object-cover"
                            />
                        </button>
                    );
                })}
            </div>

            <div className="order-1 lg:order-2">
                <div className="relative aspect-square overflow-hidden border border-white/10 bg-zinc-950">
                    <Image
                        src={activeImage}
                        alt={`${product.name}, ${t("ảnh")} ${activeImageIndex + 1}`}
                        fill
                        priority
                        sizes="(min-width: 1024px) 50vw, 100vw"
                        className="object-cover"
                    />
                </div>
            </div>
        </div>
    );
}
