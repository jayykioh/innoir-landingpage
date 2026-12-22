"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { PHOTOS } from "@/data/community";
import { COUNTRIES } from "@/data/communityCountries";
import { siteConfig } from "@/lib/site";
import { MOTION_OK } from "./motion";

const STATS = [
    { label: "Photos archived", value: PHOTOS.length, from: 0 },
    { label: "Stores", value: siteConfig.stores.length, from: 0 },
    ...(COUNTRIES.length ? [{ label: "Countries", value: COUNTRIES.length, from: 0 }] : []),
    { label: "Since", value: 2025, from: 2000 },
];

export default function CommunityStats() {
    const root = useRef<HTMLElement>(null);

    useEffect(() => {
        const mm = gsap.matchMedia(root);
        mm.add(MOTION_OK, () => {
            gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el, i) => {
                const { value, from } = STATS[i];
                const count = { n: from };
                el.textContent = String(from);
                gsap.to(count, {
                    n: value, duration: 1.8, ease: "power3.out",
                    onUpdate: () => { el.textContent = String(Math.round(count.n)); },
                    scrollTrigger: { trigger: root.current, start: "top 75%" },
                });
            });
            return () => gsap.utils.toArray<HTMLElement>("[data-count]").forEach((el, i) => { el.textContent = String(STATS[i].value); });
        });
        return () => mm.revert();
    }, []);

    return (
        <section ref={root} lang="en" aria-label="Community in numbers" className="border-y border-white/15">
            <dl className="grid divide-y divide-white/15 md:auto-cols-fr md:grid-flow-col md:divide-x md:divide-y-0">
                {STATS.map(({ label, value }) => (
                    <div key={label} className="flex items-end justify-between gap-6 px-4 py-6 md:flex-col-reverse md:items-start md:justify-end md:gap-10 md:px-6 md:py-10">
                        <dt className="pb-2 font-mono text-xs tracking-widest text-white/50 uppercase">{label}</dt>
                        <dd className="font-display text-7xl leading-none font-bold tracking-tighter tabular-nums md:text-[9vw]">
                            <span className="sr-only">{value}</span>
                            <span data-count aria-hidden="true">{value}</span>
                        </dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
