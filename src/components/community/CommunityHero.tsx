"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { T, useMarket } from "@/components/Market";
import { PHOTOS, altOf } from "@/data/community";
import { useReducedMotion } from "./motion";

// Each line breaks once more on phones, so the type can stay large.
const HEADING = [["It was", "never just"], ["about the", "clothes."]];

export default function CommunityHero() {
    const { t } = useMarket();
    const reduced = useReducedMotion();
    const root = useRef<HTMLElement>(null);
    const [slides, setSlides] = useState<typeof PHOTOS>([]);

    useEffect(() => {
        const pool = [...PHOTOS];
        let previous: (typeof PHOTOS)[number] | undefined;
        function advance() {
            if (!pool.length) pool.push(...PHOTOS);
            let index = Math.floor(Math.random() * pool.length);
            if (pool[index] === previous && pool.length > 1) index = (index + 1) % pool.length;
            const [photo] = pool.splice(index, 1);
            setSlides(previous ? [previous, photo] : [photo]);
            previous = photo;
        }

        let timer: number;
        const observer = new IntersectionObserver(([entry]) => {
            window.clearInterval(timer);
            if (!entry.isIntersecting) return;
            if (pool.length === PHOTOS.length) advance();
            if (!reduced) timer = window.setInterval(advance, 6000);
        });
        observer.observe(root.current!);
        return () => {
            observer.disconnect();
            window.clearInterval(timer);
        };
    }, [reduced]);

    return (
        <section ref={root} className="relative flex h-[100dvh] min-h-[36rem] flex-col justify-end overflow-hidden bg-black">
            {slides.map((photo, i) => (
                <Image
                    key={photo.src}
                    src={photo.src}
                    alt={i === slides.length - 1 ? t(altOf(photo)) : ""}
                    fill
                    sizes="100vw"
                    loading="eager"
                    onLoad={(event) => { event.currentTarget.style.opacity = "1"; }}
                    className="object-cover object-[50%_40%] opacity-0 grayscale motion-safe:animate-[community-zoom_8s_linear_both] transition-opacity duration-[1600ms] motion-reduce:transition-none"
                />
            ))}
            <div aria-hidden="true" className="absolute inset-0 bg-black/50" />

            <div className="relative px-4 pb-6 md:px-6 md:pb-8">
                <h1 lang="en" className="text-[12.4vw] leading-[0.98] font-bold tracking-tighter md:text-[7.3vw]">
                    {HEADING.map(([start, end], i) => (
                        <span key={start} className="block overflow-clip pb-[0.08em]">
                            <span className="block motion-safe:animate-[line-up_1.2s_cubic-bezier(0.16,1,0.3,1)_both]" style={{ animationDelay: `${0.15 + i * 0.14}s` }}><span className="block md:inline">{start} </span><span className="block md:inline">{end}</span></span>
                        </span>
                    ))}
                </h1>
                <div className="mt-6 grid items-end gap-6 md:mt-10 md:grid-cols-12">
                    <p className="max-w-xl text-base leading-relaxed text-pretty text-white/85 motion-safe:animate-[line-up_1.2s_0.5s_cubic-bezier(0.16,1,0.3,1)_both] md:col-span-6 md:text-lg">
                        <T text="Ban đầu, tụi mình chỉ muốn mở một cửa hàng quần áo. Rồi những người xa lạ bước vào, những câu chuyện bắt đầu và những người bạn mới xuất hiện." />
                    </p>
                    <p lang="en" className="font-mono text-[11px] leading-relaxed tracking-widest text-white/80 uppercase md:col-span-3 md:col-start-10 md:text-right">
                        INNOIR® Community<br />Da Nang, Vietnam<br />2025 — Ongoing
                    </p>
                </div>
            </div>
        </section>
    );
}
