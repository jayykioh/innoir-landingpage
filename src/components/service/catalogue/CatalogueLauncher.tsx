"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { T, useMarket } from "@/components/Market";
import { petDesigns, thumb } from "@/data/printing";
import { routes } from "@/lib/site";
import { drawCover } from "./pageArt";

// The book, and Three.js with it, only loads once somebody opens it.
const Catalogue = dynamic(() => import("./Catalogue"), { ssr: false });

const Opener = createContext<(design?: number) => void>(() => {});

/** Holds the one catalogue of the page; anything inside can open it. */
export function CatalogueProvider({ children }: { children: ReactNode }) {
    const router = useRouter();
    const [open, setOpen] = useState<{ design: number | null } | null>(null);
    const show = useMemo(() => (design?: number) => setOpen({ design: design ?? null }), []);
    return (
        <Opener.Provider value={show}>
            {children}
            {open && (
                <Catalogue
                    design={open.design}
                    onClose={() => setOpen(null)}
                    onContinue={pick => {
                        setOpen(null);
                        router.push(pick ? `${routes.serviceCustomize}?pet=${pick.id}&side=${pick.side}` : routes.serviceCustomize);
                    }}
                />
            )}
        </Opener.Provider>
    );
}

export function CatalogueCover() {
    const { t } = useMarket();
    const show = useContext(Opener);
    const canvas = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        const draw = () => {
            // Drawn at its size on screen: shrinking a larger one would break up the small type.
            if (canvas.current) drawCover(canvas.current, (canvas.current.clientWidth * Math.min(devicePixelRatio, 2) * 1.15) / 1000, draw);
        };
        draw();
    }, []);

    return (
        <button
            type="button"
            onClick={() => show()}
            aria-label={`${t("Mở catalogue")}: INNOIR Print Archive Vol. 01`}
            className="group relative block w-full cursor-pointer overflow-hidden border border-white/15 bg-[radial-gradient(80%_70%_at_34%_26%,#4a4a48_0%,#232323_52%,#0e0e0e_100%)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
            <span className="print-stage grid aspect-square place-items-center pb-10 [perspective:1700px] sm:aspect-[6/5] lg:aspect-square">
                <span className="print-book">
                    <span className="ground" />
                    <span className="board" />
                    <span className="tail" />
                    <span className="fore" />
                    <span className="leaf" />
                    <span className="cover"><canvas ref={canvas} aria-hidden="true" className="block size-full" /></span>
                </span>
            </span>
            <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-4 p-4 text-sm font-bold tracking-wide uppercase md:p-6">
                <span className="border-b border-white/40 pb-1 transition-colors group-hover:border-white"><T text="Mở catalogue" /> ↗</span>
                <span className="font-mono text-xs font-normal tracking-widest text-white/70">VOL. 01</span>
            </span>
        </button>
    );
}

/** The table of contents on the page itself: every name opens the book at its own spread. */
export function CatalogueSection() {
    const { t } = useMarket();
    const show = useContext(Opener);
    return (
        <section aria-labelledby="print-archive" className="border-t border-white/15">
            <div className="mx-auto grid max-w-[1680px] gap-12 px-5 py-20 md:px-10 md:py-28 lg:grid-cols-2 lg:gap-[6vw]">
                <div className="lg:sticky lg:top-28 lg:self-start">
                    <p className="font-mono text-xs leading-6 tracking-[0.2em] text-white/65 uppercase">01 / Print Archive</p>
                    <h2 id="print-archive" className="mt-6 font-sans! text-[clamp(2.25rem,9vw,5rem)] leading-[1.16] font-extrabold! tracking-normal! text-balance lg:text-[clamp(3rem,5vw,5.75rem)]">
                        <T text="Chọn hình in của bạn." />
                    </h2>
                    <p className="mt-7 max-w-xl text-lg leading-8 text-pretty text-white/75">
                        <T text="Mỗi hình in là một phần trong kho thiết kế của INNOIR. Lật từng trang, tìm một thiết kế hợp với bạn và biến nó thành chiếc áo của riêng mình." />
                    </p>
                    <button type="button" onClick={() => show()} className="mt-9 inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 bg-white px-6 text-base font-bold tracking-wide text-black uppercase transition-colors hover:bg-zinc-300 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
                        <T text="Mở catalogue" /> <span aria-hidden="true">↗</span>
                    </button>
                </div>
                <ol>
                    {petDesigns.map((design, i) => (
                        <li key={design.id} className="border-b border-white/15 first:border-t">
                            <button type="button" onClick={() => show(i)} aria-label={`${t("Mở catalogue")}: ${design.id} ${design.name}`}
                                className="group flex min-h-16 w-full cursor-pointer items-center gap-4 py-2 text-left transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-white md:gap-6">
                                <span className="w-8 shrink-0 font-mono text-sm text-white/60 group-hover:pl-2 group-hover:text-black/70">{String(i + 1).padStart(2, "0")}</span>
                                <span className="min-w-0 flex-1 text-lg leading-tight font-extrabold md:text-2xl">{design.name}</span>
                                <span className={`grid h-14 w-20 shrink-0 place-items-center p-2 md:w-24 ${design.ground === "light" ? "bg-[#f2eee4]" : "bg-[#191919]"}`}>
                                    {/* eslint-disable-next-line @next/next/no-img-element -- already a small preview */}
                                    <img src={thumb(design[design.lead ?? "front"] ?? design.front)} alt="" loading="lazy" className="max-h-10 max-w-full object-contain" />
                                </span>
                            </button>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}
