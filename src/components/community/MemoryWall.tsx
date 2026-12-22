"use client";

import Image from "next/image";
import { Patrick_Hand } from "next/font/google";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { T, useMarket } from "@/components/Market";
import { PHOTOS, PIN_COLORS, POLAROID_WALL, WALL, altOf, archiveNumber } from "@/data/community";
import { createWall, layoutWall, type Body } from "@/lib/hangingWall";
import Lightbox from "./Lightbox";
import { Lines, useReducedMotion, useReveal } from "./motion";
import { drawRope, makeRope } from "./rope";

const hand = Patrick_Hand({ subsets: ["latin", "vietnamese"], weight: "400", display: "swap" });

const RAD = Math.PI / 180;
const HANGING = WALL.map(({ photo, rotate, sticky }) => ({ width: photo.width, height: photo.height, tilt: rotate * RAD, sticky }));

// Photos lie under the ropes, pins go through both. A photo that has come off its rope is above it all.
const Z = { pulled: 99999, rope: 100000, pin: 100001, loose: 100002, loosePin: 100003 };
const DRAG_FROM = 5;
const LONG_PRESS = 260;
const PRESS_SLOP = 9;

function subscribeWidth(onChange: () => void) {
    window.addEventListener("resize", onChange);
    return () => window.removeEventListener("resize", onChange);
}
const readWidth = () => document.documentElement.clientWidth;
const serverWidth = () => 1440;

/** Browsers shorten long decimals in styles, so the server must not send any. */
const px = (value: number) => `${value.toFixed(2)}px`;
const place = (x: number, y: number, angle: number, scale = 1) => `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) rotate(${angle.toFixed(4)}rad) scale(${scale.toFixed(3)})`;

export default function MemoryWall() {
    const root = useRef<HTMLElement>(null);
    const wallRef = useRef<HTMLDivElement>(null);
    const dragged = useRef(false);
    const { t } = useMarket();
    const reduced = useReducedMotion();
    const [open, setOpen] = useState<number | null>(null);
    // shortcut: a new screen width hangs the wall afresh and forgets where photos were dragged. Keep positions if people ask.
    const width = useSyncExternalStore(subscribeWidth, readWidth, serverWidth);
    const layout = useMemo(() => layoutWall(HANGING, width), [width]);
    const { cards, ropes, paper } = layout;
    useReveal(root);

    useEffect(() => {
        const el = wallRef.current!;
        const wall = createWall(layout, reduced);
        const papers = [...el.querySelectorAll<HTMLElement>("[data-photo]")];
        const pins = [...el.querySelectorAll<HTMLElement>("[data-pin]")];
        const rows = [...el.querySelectorAll<HTMLElement>("[data-rope]")];
        const strip = makeRope(paper.rope, Math.min(2, Math.max(1, window.devicePixelRatio)));
        let top = 1;
        let press: { id: number; index: number; touch: boolean; startX: number; startY: number; x: number; y: number; timer: number } | null = null;
        let grip: { x: number; y: number } | null = null;

        const draw = (r: number) => drawRope(rows[r].firstElementChild as HTMLCanvasElement, strip, wall.line(wall.rows[r]), layout.width, ropes[r].y, r * 97);
        const show = ({ index, x, y, angle, scale }: Body) => {
            papers[index].style.transform = place(x - cards[index].width / 2, y - paper.pin, angle, scale);
            pins[index].style.transform = place(x, y, 0, scale);
        };
        const raise = (body: Body) => {
            papers[body.index].style.zIndex = String(body.knot ? Z.pulled : Z.loose);
            pins[body.index].style.zIndex = String(body.knot ? Z.pin : Z.loosePin);
        };

        function tick(_: number, elapsed: number) {
            if (grip && press) {
                // Read every frame, so the photo stays in the hand while the page is scrolled with the wheel.
                const box = el.getBoundingClientRect();
                wall.move(press.x - box.left - grip.x, press.y - box.top - grip.y);
            }
            const held = wall.hand.body;
            const { changed, moving } = wall.advance(elapsed / 1000);
            for (const row of changed) {
                const r = wall.rows.indexOf(row);
                draw(r);
                for (const { body } of row.knots) if (body) show(body);
            }
            if (held) { show(held); raise(held); }
            if (!moving) gsap.ticker.remove(tick);
        }
        // Adding the same callback again changes nothing, so this is safe to call at any time.
        const run = () => { gsap.ticker.add(tick); };

        function pickUp() {
            if (!press) return;
            const body = wall.bodies[press.index];
            const box = el.getBoundingClientRect();
            grip = { x: press.startX - box.left - body.x, y: press.startY - box.top - body.y };
            wall.grab(press.index);
            papers[body.index].toggleAttribute("data-held", true);
            dragged.current = true;
            el.style.cursor = "grabbing";
            run();
        }

        function letGo() {
            if (press) window.clearTimeout(press.timer);
            press = null;
            if (!grip) return;
            grip = null;
            const body = wall.hand.body!;
            wall.release();
            papers[body.index].toggleAttribute("data-held", false);
            papers[body.index].style.zIndex = String(++top);
            pins[body.index].style.zIndex = String(Z.pin);
            el.style.cursor = "";
            run();
            // The click that ends a drag comes right after this and must not open the photo.
            window.setTimeout(() => { dragged.current = false; });
        }

        const photoAt = (event: Event) => (event.target as Element).closest<HTMLElement>("[data-photo]");
        const down = (event: PointerEvent) => {
            const photo = photoAt(event);
            if (!photo || press || event.button !== 0) return;
            const touch = event.pointerType === "touch";
            press = { id: event.pointerId, index: Number(photo.dataset.photo), touch, startX: event.clientX, startY: event.clientY, x: event.clientX, y: event.clientY, timer: 0 };
            // On touch a swipe scrolls the page as always. Only holding a photo still for a moment picks it up.
            if (touch) press.timer = window.setTimeout(() => { pickUp(); navigator.vibrate?.(12); }, LONG_PRESS);
        };
        const move = (event: PointerEvent) => {
            if (event.pointerId !== press?.id) return;
            press.x = event.clientX;
            press.y = event.clientY;
            if (grip) return;
            const distance = Math.hypot(press.x - press.startX, press.y - press.startY);
            if (press.touch ? distance > PRESS_SLOP : distance > DRAG_FROM) {
                if (press.touch) return letGo();
                papers[press.index].setPointerCapture(press.id);
                pickUp();
            }
        };
        const up = (event: PointerEvent) => { if (event.pointerId === press?.id) letGo(); };
        const holdPage = (event: TouchEvent) => { if (grip && event.cancelable) event.preventDefault(); };
        const menu = (event: Event) => { if (press?.touch) event.preventDefault(); };
        const over = (event: PointerEvent) => {
            const photo = photoAt(event);
            if (event.pointerType !== "mouse" || press || !photo || photo.contains(event.relatedTarget as Node)) return;
            const box = photo.getBoundingClientRect();
            wall.lean(Number(photo.dataset.photo), event.clientX < box.left + box.width / 2 ? 0.024 : -0.024);
            run();
        };
        const out = (event: PointerEvent) => {
            const photo = photoAt(event);
            if (!photo || photo.contains(event.relatedTarget as Node)) return;
            wall.lean(Number(photo.dataset.photo), 0);
            run();
        };
        el.addEventListener("pointerdown", down);
        el.addEventListener("pointerover", over);
        el.addEventListener("pointerout", out);
        el.addEventListener("touchmove", holdPage, { passive: false });
        el.addEventListener("contextmenu", menu);
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
        window.addEventListener("pointercancel", up);

        wall.bodies.forEach((body) => { show(body); papers[body.index].style.zIndex = ""; });
        const met = new Set<number>();
        const watcher = new IntersectionObserver((entries) => {
            for (const { target, isIntersecting } of entries) {
                const r = rows.indexOf(target as HTMLElement);
                wall.rows[r].visible = isIntersecting;
                // Own GPU layers more than double the frame rate while dragging. Only for rows on screen, to save memory.
                for (const { body } of wall.rows[r].knots) if (body) papers[body.index].style.willChange = pins[body.index].style.willChange = isIntersecting ? "transform" : "";
                if (!isIntersecting || met.has(r)) continue;
                met.add(r);
                draw(r);
                wall.stir(r);
                run();
            }
        }, { rootMargin: "80px 0px" });
        rows.forEach((row) => watcher.observe(row));
        ScrollTrigger.refresh(); // the wall's height depends on the screen, and sections below measure from it

        return () => {
            letGo();
            watcher.disconnect();
            gsap.ticker.remove(tick);
            el.removeEventListener("pointerdown", down);
            el.removeEventListener("pointerover", over);
            el.removeEventListener("pointerout", out);
            el.removeEventListener("touchmove", holdPage);
            el.removeEventListener("contextmenu", menu);
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            window.removeEventListener("pointercancel", up);
        };
    }, [layout, reduced, cards, ropes, paper]);

    return (
        <section ref={root} className="overflow-hidden pt-4 pb-16 md:pb-24">
            <div className="grid items-center gap-10 px-4 md:grid-cols-[2fr_1fr] md:gap-6 md:px-6 lg:grid-cols-[60vw_32.5vw] lg:items-start lg:gap-[1.25vw]">
                <h2 lang="en" data-lines className="text-[10vw] leading-none tracking-tighter md:text-[6.8vw]">
                    <Lines lines={["A little piece", "of everyone."]} />
                </h2>
                <figure data-fade>
                    <Image src={POLAROID_WALL.src} alt={t("Bức tường ảnh polaroid ở cửa hàng INNOIR")} width={POLAROID_WALL.width} height={POLAROID_WALL.height} sizes="(min-width: 768px) 33vw, 100vw" className="h-auto w-full lg:aspect-[13/6] lg:object-cover" />
                    <figcaption className="mt-3 text-sm leading-relaxed text-white/60">
                        <T text="Bức tường thật ở cửa hàng. Mỗi tấm là một người đã ghé qua." />
                    </figcaption>
                </figure>
            </div>

            <div ref={wallRef} role="region" aria-label={t("Bức tường ảnh kỷ niệm")} className="relative isolate mt-10 md:mt-16" style={{ height: layout.height }}>
                <ul>
                    {WALL.map(({ photo, note, sticky }, i) => {
                        const card = cards[i];
                        const date = photo.date ? photo.date.slice(2).split("-").reverse().join(".") : `#${archiveNumber(photo)}`;
                        return (
                            <li key={photo.src} className="contents">
                                <button
                                    type="button"
                                    data-photo={i}
                                    onClick={() => { if (!dragged.current) setOpen(i); }}
                                    aria-label={`${t("Xem ảnh")} ${archiveNumber(photo)}: ${t(note)}`}
                                    className={`${hand.className} community-print absolute top-0 left-0 block cursor-grab text-left text-black select-none focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white active:cursor-grabbing`}
                                    style={{ width: px(card.width), height: px(card.height), padding: `${paper.top}px ${paper.side}px 0`, transformOrigin: `50% ${paper.pin}px`, transform: place(card.x - card.width / 2, card.y - paper.pin, card.tilt) }}
                                >
                                    <Image src={photo.src} alt={t(altOf(photo))} width={photo.width} height={photo.height} draggable={false} sizes={`${Math.ceil(card.photoWidth)}px`} className="block w-full bg-black/10" style={{ height: px(card.photoHeight) }} />
                                    <span className="flex items-center justify-between gap-1 text-[14px] leading-[0.95] md:text-[17px]" style={{ height: paper.bottom }}>
                                        <span className="text-[#19355b]">{!sticky && t(note)}</span>
                                        <span className="shrink-0 text-[10px] text-black/50 md:text-[13px]">{date}</span>
                                    </span>
                                    {sticky && (
                                        <span className="absolute left-[7%] flex w-[56%] -rotate-3 items-center justify-center bg-[#f6d94f] px-1 text-center text-[14px] leading-[1.05] text-[#19355b] shadow-[1px_3px_5px_rgb(0_0_0/0.35)] md:text-[17px]" style={{ height: paper.bottom + paper.sticky - 6, bottom: -paper.sticky }}>{t(note)}</span>
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>
                <div aria-hidden="true" className="contents">
                    {ropes.map((rope, r) => (
                        <div key={r} data-rope className="pointer-events-none absolute inset-x-0" style={{ top: px(rope.y), height: px((ropes[r + 1]?.y ?? layout.height) - rope.y), zIndex: Z.rope }}>
                            <canvas width={0} height={0} className="absolute top-0 left-0 w-full" />
                        </div>
                    ))}
                    {cards.map((card, i) => (
                        <span key={i} data-pin className="pointer-events-none absolute top-0 left-0" style={{ transform: place(card.x, card.y, 0), zIndex: Z.pin }}>
                            <span className="community-pin absolute w-[15px] -translate-1/2 md:w-[19px]" style={{ color: PIN_COLORS[(i + Math.floor(i / 7)) % PIN_COLORS.length] }} />
                        </span>
                    ))}
                </div>
            </div>
            <Lightbox photos={PHOTOS} open={open} onChange={setOpen} />
        </section>
    );
}
