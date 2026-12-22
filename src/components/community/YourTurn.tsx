"use client";

import Link from "next/link";
import { useRef } from "react";
import { ArrowUpRight } from "lucide-react";
import { T, useMarket } from "@/components/Market";
import { siteConfig } from "@/lib/site";
import { Lines, useReveal } from "./motion";

const cta = "group flex min-h-16 flex-1 items-center justify-between gap-6 border border-black px-6 font-display text-lg font-bold uppercase transition-colors hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black md:min-h-20 md:text-xl";

export default function YourTurn() {
    const root = useRef<HTMLElement>(null);
    const { t } = useMarket();
    useReveal(root);
    return (
        <section ref={root} className="bg-white px-4 pt-24 pb-6 text-black selection:bg-black selection:text-white md:px-6 md:pt-40">
            <h2 lang="en" data-lines className="text-[14vw] leading-[0.95] tracking-tighter md:text-[8.6vw]">
                <Lines lines={["The next photo", "could be yours."]} />
            </h2>

            <div className="mt-16 grid gap-14 md:mt-28 md:grid-cols-12 md:gap-6">
                {/* The empty polaroid is the point: this slot is the visitor's. */}
                <div data-fade aria-hidden="true" className="ml-2 w-44 rotate-[-4deg] self-start border border-black/70 p-3 pb-12 md:col-span-3 md:w-56">
                    <div className="aspect-[3/4] border border-dashed border-black/40" />
                </div>
                <div className="md:col-span-8 md:col-start-5">
                    <p data-fade className="text-2xl leading-snug font-semibold text-balance md:text-4xl"><T text="Vẫn còn một chỗ trống dành cho bạn." /></p>
                    <p data-fade className="mt-6 max-w-xl text-base leading-relaxed text-pretty text-black/70 md:text-lg">
                        <T text="Ghé INNOIR, chụp một tấm hình cùng tụi mình hoặc tag @innoir.store để trở thành một phần của câu chuyện này." />
                    </p>
                    <div lang="en" className="mt-10 flex flex-col gap-3 md:flex-row">
                        <a href={siteConfig.social.instagram.url} target="_blank" rel="noopener noreferrer" className={cta}>Visit Instagram <ArrowUpRight aria-hidden="true" /></a>
                        <Link href="/#location" className={cta}>Find our store <ArrowUpRight aria-hidden="true" /></Link>
                    </div>
                    <ul className="mt-12 grid gap-8 border-t border-black/20 pt-6 sm:grid-cols-2">
                        {siteConfig.stores.map(({ id, name, lines, mapQuery, hours }) => (
                            <li key={id}>
                                <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`} target="_blank" rel="noopener noreferrer" aria-label={`${name}, ${lines.join(", ")}. ${t("Xem bản đồ")}`} className="group block focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-black">
                                    <span className="font-display font-bold uppercase underline-offset-4 group-hover:underline">{name}</span>
                                    <span className="mt-2 block text-sm leading-relaxed text-black/70">{lines.map((line) => <span key={line} className="block">{line}</span>)}{hours.label}</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <p lang="en" className="mt-24 border-t border-black/20 pt-4 font-mono text-[11px] tracking-widest text-black/60 uppercase md:mt-40">INNOIR® — Built by friends. Grown by you.</p>
        </section>
    );
}
