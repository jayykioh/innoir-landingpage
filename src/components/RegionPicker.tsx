"use client";

import Image from "next/image";
import { ChevronDown, Globe } from "lucide-react";
import { useRef } from "react";
import { markets, regions, type Choice, type Region } from "@/lib/markets";
import { chooseRegion, useMarket } from "./Market";

function Flag({ id }: { id: Region }) {
    return <Image unoptimized src={`/flags/${id.toLowerCase()}.png`} width={30} height={20} alt="" className="h-4 w-6 object-cover ring-1 ring-black/10 sm:h-5 sm:w-[30px]" />;
}

export default function RegionPicker() {
    const { choice, region, market, t } = useMarket();
    const id = "innoir-region-picker";
    const panel = useRef<HTMLDivElement>(null);
    const trigger = useRef<HTMLButtonElement>(null);
    const title = t("Ngôn ngữ và tiền tệ");

    function select(value: Choice) {
        chooseRegion(value);
        panel.current?.hidePopover();
        trigger.current?.focus({ preventScroll: true });
    }

    return (
        <div className="group">
            <button ref={trigger} type="button" popoverTarget={id} aria-label={`${title} · ${region} ${market.currency}`}
                className="flex min-h-9 cursor-pointer items-center gap-1.5 text-xs font-semibold sm:text-sm">
                <Flag id={region} />
                {region}
                <span className="hidden font-mono text-xs font-normal opacity-75 min-[365px]:inline">{market.currency}</span>
                <ChevronDown size={14} className="group-has-[:popover-open]:rotate-180" />
            </button>
            <div ref={panel} id={id} popover="auto" data-lenis-prevent="" role="group" aria-label={title}
                className="fixed inset-auto top-[68px] right-4 m-0 max-h-[calc(100dvh-84px)] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto overscroll-contain border border-black/10 bg-white p-3 text-sm text-neutral-950 shadow-2xl md:top-[77px] md:right-6 md:max-h-[calc(100dvh-93px)]">
                <p className="px-3 pt-2 pb-3 font-medium text-neutral-600">{title}</p>
                {(["auto", ...regions] as const).map(value => {
                    const option = value === "auto" ? null : markets[value];
                    return (
                        <button key={value} type="button" aria-pressed={choice === value} onClick={() => select(value)}
                            className="grid w-full cursor-pointer grid-cols-[30px_1fr_auto] items-center gap-4 px-3 py-2.5 text-left hover:bg-neutral-50 focus-visible:outline-2 focus-visible:-outline-offset-2 aria-pressed:bg-neutral-100">
                            {value === "auto" ? <Globe size={19} className="justify-self-center" /> : <Flag id={value} />}
                            <span lang={option?.locale}>
                                <span className={choice === value ? "font-semibold text-red-700" : "font-medium"}>{option?.language ?? t("Tự động")}</span>
                                <span className="mt-0.5 block text-xs leading-5 text-neutral-600">{option?.country ?? t("Theo múi giờ và ngôn ngữ thiết bị")}</span>
                            </span>
                            <span className="font-mono text-xs text-neutral-600">{option?.currency}</span>
                        </button>
                    );
                })}
                <p className="mt-2 border-t border-neutral-200 px-3 pt-3 pb-1 text-xs text-neutral-600">
                    {t("Giá quy đổi tham khảo")} · <a className="underline" href="https://www.exchangerate-api.com" target="_blank" rel="noopener noreferrer">ExchangeRate-API</a>
                </p>
            </div>
        </div>
    );
}
