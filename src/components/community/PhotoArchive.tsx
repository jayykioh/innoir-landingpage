"use client";

import Image from "next/image";
import { Play } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { T, useMarket } from "@/components/Market";
import { PHOTOS, altOf, archiveNumber, type CommunityPhoto } from "@/data/community";
import { ROWS, pack } from "@/lib/masonry";
import Lightbox from "./Lightbox";
import LittleStory, { STORIES } from "./LittleStory";
import { Lines, MOTION_OK, useReveal } from "./motion";

const GROUP = 13;
const MORE = 24;

const COLUMNS = [2, 3, 4, 5];

function Grid({ photos, offset, onOpen }: { photos: CommunityPhoto[]; offset: number; onOpen: (index: number) => void }) {
    const { t } = useMarket();
    const ratios = photos.map(({ width, height }) => width / height);
    const layouts = COLUMNS.map((columns) => pack(ratios, columns));
    return (
        <div className="@container px-1 md:px-2">
            <ul style={{ "--rows": ROWS } as CSSProperties} className="grid auto-rows-[calc(100cqw/var(--n)/var(--rows))] grid-cols-[repeat(var(--n),1fr)] [--n:2] md:[--n:3] lg:[--n:4] 2xl:[--n:5]">
                {photos.map((photo, i) => {
                    const areas = layouts.map((layout, n) => [`--a${COLUMNS[n]}`, `${layout[i].row + 1} / ${layout[i].col + 1} / span ${layout[i].rows} / span ${layout[i].span}`]);
                    const [base, md, lg, xl] = layouts.map((layout, n) => Math.ceil((layout[i].span * 100) / COLUMNS[n]));
                    return (
                        <li
                            key={photo.src}
                            data-cell
                            style={Object.fromEntries(areas) as CSSProperties}
                            className="p-1 [grid-area:var(--a2)] md:[grid-area:var(--a3)] lg:[grid-area:var(--a4)] 2xl:[grid-area:var(--a5)]"
                        >
                            <button
                                type="button"
                                onClick={() => onOpen(offset + i)}
                                className="group relative block size-full cursor-zoom-in overflow-hidden bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                            >
                                <Image
                                    src={photo.src}
                                    alt={t(altOf(photo))}
                                    fill
                                    sizes={`(min-width: 1536px) ${xl}vw, (min-width: 1024px) ${lg}vw, (min-width: 768px) ${md}vw, ${base}vw`}
                                    className="object-cover duration-700 ease-out group-hover:scale-[1.03] motion-safe:transition-[scale,filter] pointer-fine:grayscale-[0.75] pointer-fine:group-hover:grayscale-0 pointer-fine:group-focus-visible:grayscale-0"
                                />
                                <span className="absolute bottom-2 left-2 font-mono text-[10px] tracking-widest text-white [text-shadow:0_0_6px_#000]">NO.{archiveNumber(photo)}</span>
                                {photo.video && <Play size={20} strokeWidth={1.25} aria-hidden="true" className="absolute top-3 right-3" />}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}

export default function PhotoArchive() {
    const root = useRef<HTMLElement>(null);
    const head = useRef<HTMLDivElement>(null);
    const { market } = useMarket();
    const [extra, setExtra] = useState(MORE);
    const [open, setOpen] = useState<number | null>(null);
    useReveal(head); // not root: the stories inside reveal themselves

    const told = STORIES.length * GROUP;
    const shown = told + extra;

    useEffect(() => {
        const mm = gsap.matchMedia(root);
        mm.add(MOTION_OK, () => {
            const cells = gsap.utils.toArray<HTMLElement>("[data-cell]").filter((cell) => cell.getBoundingClientRect().top > window.innerHeight);
            gsap.set(cells, { opacity: 0, y: 32 });
            ScrollTrigger.batch(cells, {
                start: "top 95%",
                once: true,
                onEnter: (batch) => gsap.to(batch, { opacity: 1, y: 0, duration: 0.9, stagger: 0.07, ease: "power2.out" }),
            });
        });
        return () => mm.revert();
    }, [market.locale]);

    // The page got longer or shorter, so everything below has moved.
    useEffect(() => { ScrollTrigger.refresh(); }, [extra]);

    return (
        <section ref={root}>
            <div ref={head} className="px-4 pt-8 pb-10 md:px-6 md:pb-16">
                <h2 lang="en" data-lines className="text-[9.4vw] leading-none tracking-tighter">
                    <Lines lines={["Real people.", "Real moments."]} />
                </h2>
            </div>

            {STORIES.map((story, i) => (
                <Fragment key={story.title[0]}>
                    <Grid photos={PHOTOS.slice(i * GROUP, (i + 1) * GROUP)} offset={i * GROUP} onOpen={setOpen} />
                    <LittleStory index={i} />
                </Fragment>
            ))}
            <Grid photos={PHOTOS.slice(told, shown)} offset={told} onOpen={setOpen} />

            {shown < PHOTOS.length && (
                <div className="px-4 pt-10 md:px-6">
                    <button type="button" onClick={() => setExtra(extra + MORE)} className="min-h-12 w-full cursor-pointer border-y border-white/15 font-mono text-xs tracking-widest text-white/70 uppercase transition-colors hover:bg-white hover:text-black focus-visible:outline-2 focus-visible:outline-white">
                        <T text="Xem thêm ảnh" /> ({PHOTOS.length - shown})
                    </button>
                </div>
            )}
            <Lightbox photos={PHOTOS} open={open} onChange={setOpen} />
        </section>
    );
}
