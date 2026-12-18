"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { T } from "@/components/Market";
import { routes } from "@/lib/site";

gsap.registerPlugin(useGSAP, ScrollTrigger);

// Full-bleed photo menu: pointing at an entry swaps the photo behind it.
const ENTRIES = [
    { label: "Hàng mới", href: "/#shop", image: "/photo/studio/DSCF3394.webp", position: "50% 30%" },
    { label: "Apocalypse", href: "/collections/apocalypse", image: "/photo/collections/apocalypse/apocalypse.jpg", position: "50% 35%", fresh: true },
    { label: "Thương hiệu", href: routes.identity, image: "/photo/identity.jpg", position: "50% 40%" },
    { label: "Cộng đồng", href: routes.community, image: "/photo/z7407913834487_49735fe8bf1022a640133153d95902f2.jpg", position: "50% 45%" },
    { label: "Cửa hàng", href: "/#location", image: "/photo/grandopening.jpg", position: "50% 50%" },
];

export default function Explore() {
    const [active, setActive] = useState(0);
    const section = useRef<HTMLElement>(null);

    // Touch screens cannot point at an entry, so the photos take turns there.
    useEffect(() => {
        if (!window.matchMedia("(hover: none)").matches || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const timer = window.setInterval(() => setActive(index => (index + 1) % ENTRIES.length), 4000);
        return () => window.clearInterval(timer);
    }, []);

    useGSAP(() => {
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        gsap.fromTo(".explore-photos", { yPercent: -8 }, {
            yPercent: 8,
            ease: "none",
            scrollTrigger: { trigger: section.current, start: "top bottom", end: "bottom top", scrub: true },
        });
    }, { scope: section });

    return (
        <section ref={section} id="explore" className="border-grid-b relative h-[100dvh] min-h-[36rem] overflow-hidden bg-black text-white">
            <div className="explore-photos absolute inset-x-0 -inset-y-[10%]" aria-hidden="true">
                {ENTRIES.map((entry, index) => (
                    <Image
                        key={entry.href}
                        src={entry.image}
                        alt=""
                        fill
                        sizes="100vw"
                        style={{ objectPosition: entry.position }}
                        className={`object-cover transition-[opacity,scale] duration-700 ease-out motion-reduce:transition-none ${index === active ? "scale-100 opacity-100" : "scale-105 opacity-0"}`}
                    />
                ))}
            </div>
            <div className="absolute inset-0 bg-black/35" aria-hidden="true" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/75 via-black/30 to-transparent" aria-hidden="true" />

            <div className="relative flex h-full flex-col justify-end gap-10 px-4 pb-12 md:px-[5vw] md:pb-16">
                <h2 className="font-mono text-xs uppercase tracking-widest text-white/70"><T text="Khám phá" /></h2>
                <div className="flex items-end gap-6 md:gap-10">
                    <nav className="flex flex-col" aria-label="INNOIR">
                        {ENTRIES.map(({ label, href, fresh }, index) => (
                            <Link
                                key={href}
                                href={href}
                                onMouseEnter={() => setActive(index)}
                                onFocus={() => setActive(index)}
                                className={`flex min-h-11 items-center gap-3 font-display text-[clamp(1.75rem,4.6vw,4rem)] leading-[1.05] font-black tracking-tighter uppercase transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white ${index === active ? "text-white" : "text-white/35 hover:text-white/70"}`}
                            >
                                <T text={label} />
                                {fresh && (
                                    <span className="border border-current px-1.5 py-0.5 font-mono text-[10px] font-normal tracking-widest md:text-xs">
                                        <T text="Mới" />
                                    </span>
                                )}
                            </Link>
                        ))}
                    </nav>
                    {/* Counter, as on a film strip: current entry over the line, total below. */}
                    <div className="hidden flex-col items-center gap-3 self-stretch py-3 font-mono text-xs text-white/70 sm:flex" aria-hidden="true">
                        <span className="text-white">{String(active + 1).padStart(2, "0")}</span>
                        <span className="relative w-px flex-1 bg-white/20">
                            <span
                                className="absolute inset-x-0 top-0 bg-white transition-[height] duration-500 motion-reduce:transition-none"
                                style={{ height: `${((active + 1) / ENTRIES.length) * 100}%` }}
                            />
                        </span>
                        <span>{String(ENTRIES.length).padStart(2, "0")}</span>
                    </div>
                </div>
                <Link
                    href={routes.shop}
                    className="group flex min-h-12 w-fit items-center gap-4 border border-white/30 bg-white/10 px-6 font-mono text-sm tracking-widest uppercase backdrop-blur-md transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                >
                    <T text="Mua tất cả" />
                    <ArrowUpRight size={18} aria-hidden="true" className="motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5 motion-safe:group-hover:-translate-y-0.5" />
                </Link>
            </div>
        </section>
    );
}
