"use client";

import { useMarket } from "@/components/Market";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { POLAROID_WALL } from "@/data/community";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/site";

// Two tall photos frame four small ones on desktop.
const PHOTOS = [
    { src: "/photo/community/innoir-45.jpg", tall: true },
    { src: "/photo/community/innoir-28.jpg" },
    { src: "/photo/community/innoir-29.jpg" },
    { src: "/photo/community/innoir-30.jpg", tall: true },
    { src: "/photo/community/innoir-87.jpg" },
    { src: "/photo/community/innoir-90.jpg" },
];

export default function Community() {
    const { t } = useMarket();
    return (
        <section className="border-grid-b px-4 py-16 md:px-6 md:pt-24 md:pb-10" id="community">
            <Link href={routes.community}
                className="group/preview container mx-auto flex flex-col gap-7 text-white focus-visible:outline-2 focus-visible:outline-offset-4">
                <div className="flex flex-wrap items-center justify-between gap-5">
                    <div>
                        <h2 className="text-4xl md:text-6xl">{t("Cộng đồng")}</h2>
                        <p className="mt-3 max-w-xl text-base leading-relaxed text-white/70">{t("Khám phá bức tường ảnh và bản đồ quê hương của những người bạn từng ghé INNOIR.")}</p>
                    </div>
                    <span className="inline-flex items-center gap-5 bg-white px-5 py-4 text-sm font-bold text-black uppercase">
                        {t("Xem cộng đồng")}
                        <ArrowRight aria-hidden className="motion-safe:transition-transform motion-safe:group-hover/preview:translate-x-1" />
                    </span>
                </div>
                <div aria-hidden="true" className="relative grid max-md:aspect-[8/9] grid-cols-2 grid-rows-3 gap-2 md:h-[clamp(22rem,32vw,44rem)] md:grid-cols-4 md:grid-rows-2 md:gap-3">
                    {PHOTOS.map(({ src, tall }) => (
                        <div key={src} className={cn("group relative min-h-0 overflow-hidden bg-zinc-950", tall && "md:row-span-2")}>
                            <Image
                            src={src}
                            alt=""
                            fill
                            sizes="(min-width: 768px) 25vw, 50vw"
                            className="object-cover object-[50%_40%] transition duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none md:grayscale md:group-hover:grayscale-0"
                        />
                        </div>
                ))}
                    <div className="absolute top-1/3 left-1/2 w-[28%] md:top-1/2 -translate-1/2 -rotate-6 bg-[#faf9f4] p-[1%] pb-[3%] shadow-2xl motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover/preview:rotate-0 md:w-[14%] md:p-[0.55%] md:pb-[1.6%]">
                        <Image {...POLAROID_WALL} alt="" sizes="(min-width: 768px) 14vw, 28vw" className="h-auto w-full" />
                        <span className="community-pin absolute top-[4%] left-1/2 w-3 -translate-1/2 text-red-500 md:w-5" />
                    </div>
                </div>
            </Link>
        </section>
    );
}
