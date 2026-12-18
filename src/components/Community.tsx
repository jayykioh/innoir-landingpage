"use client";

import { useMarket } from "@/components/Market";
import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { routes } from "@/lib/site";

// Two tall photos frame four small ones on desktop.
const PHOTOS = [
    { src: "/photo/z7407913881371_72d0eee954bd1de0a03592f2afb7707b.jpg", tall: true },
    { src: "/photo/z7407913851998_eee7d9c5aa0b25c3e89d05a6a2b05b37.jpg" },
    { src: "/photo/z7407913834487_49735fe8bf1022a640133153d95902f2.jpg" },
    { src: "/photo/z7407913921170_0306bd1a09442186f812b70fa487a719.jpg", tall: true },
    { src: "/photo/z7407913875001_c6677f8077b8a45723d48d9deca40f57.jpg" },
    { src: "/photo/z7407913827839_b50e0d2f2b634172de706c2b052aa6d7.jpg" },
];

export default function Community() {
    const { t } = useMarket();
    return (
        <section
            className="border-grid-b flex flex-col gap-6 px-4 py-16 md:min-h-[100dvh] md:px-6 md:pt-24 md:pb-10"
            id="community"
        >
            <h2 className="container mx-auto text-4xl text-white md:text-6xl">{t("Cộng đồng")}</h2>

            <div className="container mx-auto grid h-[80dvh] grid-cols-2 grid-rows-3 gap-3 md:h-auto md:flex-1 md:grid-cols-4 md:grid-rows-2">
                {PHOTOS.map(({ src, tall }) => (
                    <div key={src} className={cn("group relative min-h-0 overflow-hidden bg-zinc-950", tall && "md:row-span-2")}>
                        <Image
                            src={src}
                            alt={t("Khách ghé INNOIR Store, Đà Nẵng")}
                            fill
                            sizes="(min-width: 768px) 25vw, 50vw"
                            className="object-cover object-[50%_40%] transition duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transition-none md:grayscale md:group-hover:grayscale-0"
                        />
                    </div>
                ))}
            </div>

            <Link
                href={routes.community}
                className="mx-auto flex min-h-12 items-center rounded-full border border-white/20 px-8 font-mono text-sm tracking-widest text-white uppercase transition-colors duration-300 hover:border-white hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
                {t("Xem cộng đồng")}
            </Link>
        </section>
    );
}
