"use client";

import { useRef, useState, type MouseEvent } from "react";
import { PRODUCT_STATUS_LABEL, type CollectionProduct } from "@/data/collections";
import { Price, T, useMarket } from "@/components/Market";
import { siteConfig } from "@/lib/site";

const BUTTON =
    "flex min-h-12 items-center justify-center px-5 text-center text-base font-bold transition-[background-color,color,transform] duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const PRIMARY = `${BUTTON} bg-white text-black hover:bg-zinc-300`;

export default function PurchaseActions({ product }: { product: CollectionProduct }) {
    const { t } = useMarket();
    const [size, setSize] = useState("");
    const [needsSize, setNeedsSize] = useState(false);
    const [copied, setCopied] = useState<boolean | null>(null);
    const sizesRef = useRef<HTMLFieldSetElement>(null);

    if (product.status !== "available") {
        return <p className="border border-white/15 p-4 text-base text-white/80"><T text={PRODUCT_STATUS_LABEL[product.status]} /></p>;
    }

    const message = t("Chào INNOIR, mình muốn mua {name}, size {size}.").replace("{name}", product.name).replace("{size}", size);

    const handleOrder = (event: MouseEvent) => {
        sizesRef.current?.scrollIntoView({ block: "center" });

        if (!size) {
            event.preventDefault();
            setNeedsSize(true);
            sizesRef.current?.querySelector("input")?.focus({ preventScroll: true });
            return;
        }

        // Social chats cannot be pre-filled: show the message at once, then confirm if the copy worked.
        setCopied(false);
        navigator.clipboard?.writeText(message).then(
            () => setCopied(true),
            () => {},
        );
    };

    const instagram = {
        href: siteConfig.social.instagram.url,
        target: "_blank",
        rel: "noreferrer",
        onClick: handleOrder,
    };

    return (
        <div>
            <fieldset ref={sizesRef} aria-describedby={needsSize ? "size-error" : undefined}>
                <legend className="text-base text-white"><T text="Chọn size" /></legend>
                <div className="mt-3 flex flex-wrap gap-2">
                    {product.sizes.map(option => (
                        <label
                            key={option}
                            className="relative flex h-12 min-w-12 cursor-pointer items-center justify-center border border-white/30 px-4 text-base text-white transition-colors hover:border-white has-checked:border-white has-checked:bg-white has-checked:text-black has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white"
                        >
                            <input
                                type="radio"
                                name="size"
                                value={option}
                                checked={size === option}
                                onChange={() => {
                                    setSize(option);
                                    setNeedsSize(false);
                                    setCopied(null);
                                }}
                                className="absolute inset-0 cursor-pointer opacity-0"
                            />
                            {option}
                        </label>
                    ))}
                </div>
                {needsSize && (
                    <p id="size-error" role="alert" className="mt-3 text-base text-red-400">
                        <T text="Bạn chọn size trước nhé." />
                    </p>
                )}
            </fieldset>

            <p className="mt-3 text-sm leading-6 text-white/60"><T text="Chưa chắc size? Nhắn chiều cao và cân nặng, shop tư vấn cho bạn." /></p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <a {...instagram} className={`${PRIMARY} max-lg:hidden`}>
                    <T text="Đặt qua Instagram" />
                </a>
                <a
                    {...instagram}
                    href={siteConfig.social.facebook.url}
                    className={`${BUTTON} border border-white/30 text-white hover:border-white hover:bg-white hover:text-black max-lg:col-span-full`}
                >
                    <T text="Đặt qua Facebook" />
                </a>
            </div>

            <div role="status">
                {copied !== null && (
                    <p className="mt-4 border border-white/15 p-4 text-base leading-7 text-white/80">
                        {t(copied ? "Đã chép tin nhắn đặt hàng, bạn dán vào khung chat là xong:" : "Bạn gửi shop tin nhắn này nhé:")}{" "}
                        <span className="text-white select-all">{message}</span>
                    </p>
                )}
            </div>

            <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-white/15 bg-black px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
                <p className="text-base leading-tight font-semibold text-white">
                    <Price value={product.priceVnd} />
                    <span className="block text-sm font-normal text-white/70">{size ? `${t("Kích cỡ")} ${size}` : t("Chưa chọn size")}</span>
                </p>
                <a {...instagram} className={PRIMARY}>
                    <T text="Đặt qua Instagram" />
                </a>
            </div>
        </div>
    );
}
