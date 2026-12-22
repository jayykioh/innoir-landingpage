"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { T, useMarket } from "@/components/Market";
import { DA_NANG } from "@/data/communityCountries";
import { Lines, useReducedMotion, useReveal } from "./motion";

// Three.js is only fetched when the section is close.
const Globe = dynamic(() => import("./Globe"), { ssr: false });
const GlobeFallback = dynamic(() => import("./GlobeFallback"), { ssr: false });

const COPY = [
    "Tụi mình bắt đầu từ một góc nhỏ ở Đà Nẵng.",
    "Rồi có những người bạn đến từ những nơi mà tụi mình chưa từng đặt chân tới.",
    "Có người nói tiếng Việt, có người nói tiếng Anh, cũng có những lúc cả hai chỉ biết cười và dùng tay để hiểu nhau.",
    "Nhưng trước khi rời đi, tụi mình vẫn có thể đứng cạnh nhau và chụp chung một tấm hình.",
];

export default function WorldMap() {
    const root = useRef<HTMLElement>(null);
    const { t } = useMarket();
    const reduced = useReducedMotion();
    const [near, setNear] = useState(false);
    const [failed, setFailed] = useState(false);
    const fail = useCallback(() => setFailed(true), []);
    useReveal(root);

    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            if (!entries.some((entry) => entry.isIntersecting)) return;
            setNear(true);
            observer.disconnect();
        }, { rootMargin: "800px 0px" });
        observer.observe(root.current!);
        return () => observer.disconnect();
    }, []);

    return (
        <section ref={root} className="relative overflow-hidden px-4 py-24 md:px-6 lg:flex lg:min-h-[max(100svh,66vw)] lg:flex-col lg:justify-center lg:py-32">
            <div className="relative z-10 lg:w-[38%]">
                <p data-fade lang="en" className="font-mono text-[11px] tracking-[0.18em] text-white/60 uppercase">INNOIR® / Global community</p>
                <h2 lang="en" data-lines className="mt-6 text-[10.4vw] leading-[1.02] tracking-tighter whitespace-nowrap md:text-[8.5vw] lg:mt-8 lg:text-[4.3vw]">
                    <Lines lines={["Different", "places.", "Same energy."]} />
                </h2>
            </div>

            {/* The canvas is larger than the globe, so arcs and glow fade out before its edge. */}
            <div role="img" aria-label={t("Quả địa cầu với những đường nối minh họa từ Đà Nẵng đi khắp thế giới")} className="relative -mx-4 -my-[7vw] aspect-square w-[118vw] max-w-[60rem] -translate-x-[9vw] md:-mx-6 lg:absolute lg:top-1/2 lg:left-[71%] lg:m-0 lg:w-[76vw] lg:max-w-none lg:-translate-1/2">
                {near && (failed ? <GlobeFallback /> : <Globe reduced={reduced} onFail={fail} />)}
            </div>

            <div className="relative z-10 lg:mt-12 lg:w-[31%]">
                <div className="max-w-md space-y-5 text-base leading-relaxed text-white/70">
                    {COPY.map((paragraph) => <p key={paragraph} data-fade className="text-pretty"><T text={paragraph} /></p>)}
                </div>
                <p data-fade lang="en" className="mt-10 font-mono text-[11px] tracking-[0.18em] text-white/60 tabular-nums">
                    {DA_NANG.lat.toFixed(2)}° N, {DA_NANG.lng.toFixed(2)}° E
                </p>
            </div>
        </section>
    );
}
