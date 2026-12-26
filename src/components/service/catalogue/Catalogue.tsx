"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from "react";
import { ArrowLeftToLine, ChevronLeft, ChevronRight, Contrast, LayoutGrid, Maximize, Minimize, X } from "lucide-react";
import { useMarket } from "@/components/Market";
import { details, findPrint, thumb, type Detail, type Ground, type Pick } from "@/data/printing";
import { buildOpenings, buildPages, openingOf, pageOfDesign } from "@/lib/printing/book";
import type BookScene from "./BookScene";
import { loadFonts, PageStore, RATIO, type Action, type Hotspot } from "./pageArt";

const PAGES = buildPages(details.length);
const TOTAL = PAGES.length;
/** Room above and below the book that a turning or tilted page may rise into. */
const HEADROOM = 56;
const FOOTROOM = 64;
/** An inline book narrower than this shows one page at a time; CatalogueLauncher changes its shape at the same width. */
const INLINE_SPREAD = 520;
const MEMORY = "innoir-catalogue";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const ICON = `grid size-11 cursor-pointer place-items-center text-white/70 transition-colors hover:text-white ${FOCUS}`;
const BUTTON = `inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 px-5 text-sm font-bold uppercase tracking-wide transition-colors ${FOCUS}`;
const GROUND: Record<Ground, string> = { light: "bg-[#f2eee4]", dark: "bg-[#101010]" };

type Memory = { page: number; pick: Pick | null };
let memory: Memory | null = null;
/** The page and the choice survive closing the book, and a reload within the same tab. */
function recall(): Memory {
    if (memory) return memory;
    memory = { page: 0, pick: null };
    try {
        const saved = JSON.parse(sessionStorage.getItem(MEMORY) ?? "null");
        if (Number.isInteger(saved?.page) && saved.page >= 0 && saved.page < TOTAL) memory.page = saved.page;
        if (details.some(item => item.name === saved?.pick?.id)) memory.pick = { id: saved.pick.id, side: "front" };
    } catch { /* Storage may be blocked in private browsing. */ }
    return memory;
}
function remember(patch: Partial<Memory>) {
    memory = { ...recall(), ...patch };
    try { sessionStorage.setItem(MEMORY, JSON.stringify(memory)); } catch { /* Kept in memory. */ }
}

type Props = { onContinue: (pick: Pick | null) => void };
type Zoom = { src: string; ground: Ground; label: string };
type Placed = Hotspot & { css: { left: number; top: number; width: number; height: number } };

export default function Catalogue({ onContinue }: Props) {
    const { t, market } = useMarket();
    const shell = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const mount = useRef<HTMLDivElement>(null);
    const book = useRef<{ go: (page: number) => void; step: (by: 1 | -1) => void; scene: BookScene | null; store: PageStore } | null>(null);
    const dragged = useRef(false);

    const [page, setPage] = useState(() => recall().page);
    const pageRef = useRef(page);
    const [single, setSingle] = useState<boolean | null>(null);
    const [plain, setPlain] = useState(false);
    const [ready, setReady] = useState(false);
    const [spots, setSpots] = useState<Placed[]>([]);
    const [pick, setPick] = useState<Pick | null>(() => recall().pick);
    const [sheet, setSheet] = useState(false);
    const [contents, setContents] = useState(false);
    const [zoom, setZoom] = useState<Zoom | null>(null);
    const [full, setFull] = useState(false);

    useEffect(() => {
        const watch = new ResizeObserver(([{ contentRect: { width, height } }]) => setSingle(document.fullscreenElement ? width / height < 1.1 : width < INLINE_SPREAD));
        watch.observe(stage.current!);
        const sync = () => setFull(Boolean(document.fullscreenElement));
        document.addEventListener("fullscreenchange", sync);
        return () => {
            watch.disconnect();
            document.removeEventListener("fullscreenchange", sync);
        };
    }, []);

    const locale = market.locale;
    const translate = useRef(t);
    useEffect(() => { translate.current = t; });

    // Builds the book for this screen: in 3D where WebGL works, otherwise as flat pages.
    useEffect(() => {
        if (single === null) return;
        const holder = mount.current!;
        const area = stage.current!;
        const openings = buildOpenings(TOTAL, single);
        const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
        // At least two dots per pixel, so type stays sharp on a tilted page; capped so a full screen does not choke the GPU.
        const sharp = Math.sqrt(6e6 / (area.clientWidth * (area.clientHeight + HEADROOM + FOOTROOM)));
        const ratio = Math.min(Math.max(devicePixelRatio, 2), 3, Math.max(sharp, 1));
        let cancelled = false;
        let clean = () => {};

        (async () => {
            const [module] = await Promise.all([
                plain ? null : import("./BookScene").catch(() => null),
                loadFonts(`${details.map(item => item.name).join("")}${translate.current("Chưa thấy mẫu hợp với bạn?")}${translate.current("Mang thiết kế của bạn tới, tụi mình in giúp.")} 0123456789`),
            ]);
            if (cancelled) return;

            if (!module && !plain) {
                setPlain(true);
                return;
            }
            const width = area.clientWidth, height = area.clientHeight;
            const pageWidth = Math.min(height / RATIO, width / (single ? 1 : 2));
            const scale = Math.min(Math.max((pageWidth * ratio * 1.4) / 1000, 1), 2);
            let at = openingOf(openings, pageRef.current);
            let scene: BookScene | null = null;
            let resting = true;
            let show = () => {};

            const flatBoxes = () => {
                const h = Math.min(area.clientHeight, (area.clientWidth / (single ? 1.06 : 2.06)) * RATIO);
                const w = h / RATIO;
                return { w, h, top: (area.clientHeight - h) / 2, left: area.clientWidth / 2 - (single ? w / 2 : w) };
            };
            const place = () => {
                if (!resting) return;
                const { left, right } = openings[at];
                setSpots([left, right].flatMap(index => index === null ? [] : store.get(index).spots.map(spot => {
                    if (scene) return { ...spot, css: scene.project(index, spot) };
                    const box = flatBoxes();
                    const unit = box.w / 1000;
                    return { ...spot, css: { left: box.left + spot.x * unit + (index === right && !single ? box.w : 0), top: box.top + spot.y * unit, width: spot.w * unit, height: spot.h * unit } };
                })));
            };
            const store = new PageStore({ pages: PAGES, scale, single, t: text => translate.current(text) }, index => {
                scene?.redrawn(index);
                place(); // pictures give the hotspots their real size
            });
            const rest = (to: number) => {
                at = to;
                resting = true;
                pageRef.current = openings[to].left ?? openings[to].right ?? 0;
                setPage(pageRef.current);
                remember({ page: pageRef.current });
                place();
            };

            if (module) {
                const canvas = document.createElement("canvas");
                canvas.style.cssText = `position:absolute;left:0;top:${-HEADROOM}px;width:100%;height:calc(100% + ${HEADROOM + FOOTROOM}px)`;
                try {
                    scene = new module.default(canvas, {
                        openings, single, start: at, reduced, store,
                        onRest: rest,
                        onMove: () => { resting = false; setSpots([]); },
                        onLost: () => setPlain(true),
                        onSpot: (index, x, y, run) => {
                            const spot = store.get(index).spots.findLast(({ x: left, y: top, w, h }) => x >= left && x <= left + w && y >= top && y <= top + h);
                            if (spot && run) perform.current(spot.action);
                            return Boolean(spot);
                        },
                    });
                    holder.append(canvas);
                } catch {
                    setPlain(true);
                    return;
                }
            }
            if (scene) {
                const live = scene;
                book.current = { scene: live, store, go: to => live.go(openingOf(openings, to)), step: by => live.step(by) };
            } else {
                show = () => {
                    const { left, right } = openings[at];
                    const box = flatBoxes();
                    holder.replaceChildren(...[left, right].flatMap((index, i) => {
                        if (index === null) return [];
                        const { canvas } = store.get(index);
                        canvas.style.cssText = `position:absolute;top:${box.top}px;left:${box.left + (single ? 0 : i * box.w)}px;width:${box.w}px;height:${box.h}px;box-shadow:0 24px 60px #000a`;
                        return [canvas];
                    }));
                    store.keep(new Set([left, right].filter(index => index !== null)));
                };
                const go = (to: number) => {
                    at = Math.min(Math.max(to, 0), openings.length - 1);
                    show();
                    rest(at);
                };
                book.current = { scene: null, store, go: to => go(openingOf(openings, to)), step: by => go(at + by) };
            }

            const fit = () => {
                if (scene) scene.resize(area.clientWidth, area.clientHeight, HEADROOM, FOOTROOM, ratio);
                else show();
                place();
            };
            const watch = new ResizeObserver(fit);
            watch.observe(area);
            fit();
            rest(at);
            setReady(true);
            clean = () => {
                watch.disconnect();
                scene?.dispose();
                holder.replaceChildren();
                book.current = null;
            };
        })();

        return () => {
            cancelled = true;
            clean();
            setSpots([]);
        };
    }, [single, plain, locale, full]); // full screen: drawn again at its own size, so it stays sharp

    const choose = useCallback((next: Pick | null) => {
        setPick(next);
        remember({ pick: next });
    }, []);

    const jump = (to: number) => {
        setContents(false);
        setZoom(null);
        setSheet(false);
        book.current?.go(to);
    };

    const act = (action: Action) => {
        if (action.type === "zoom") setZoom(action);
        if (action.type === "own") onContinue(null);
    };

    const isPicked = (design: Detail) => design.name === pick?.id;
    const select = (design: Detail) => {
        choose({ id: design.name, side: "front" });
        setSheet(true);
    };

    const perform = useRef(act);
    useEffect(() => { perform.current = act; });

    const toggleFull = () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else shell.current?.requestFullscreen().catch(() => {});
    };

    const back = () => {
        if (zoom) setZoom(null);
        else if (contents) setContents(false);
        else if (sheet) setSheet(false);
    };

    const keys = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
            event.preventDefault();
            back();
            return;
        }
        if (zoom || contents || (event.target as HTMLElement).matches("input")) return;
        if (event.key === "ArrowRight") book.current?.step(1);
        if (event.key === "ArrowLeft") book.current?.step(-1);
        if (event.key === "Home") { event.preventDefault(); jump(0); }
    };

    const scene = () => book.current?.scene;
    const swipe = useRef<number | null>(null); // flat pages only
    const pointer = {
        onPointerDown: (event: PointerEvent) => {
            dragged.current = false;
            swipe.current = event.clientX;
            scene()?.down(event.nativeEvent);
        },
        onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
            if (!scene()?.move(event.nativeEvent) || dragged.current) return;
            dragged.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
        },
        onPointerUp: (event: PointerEvent) => {
            if (!scene() && swipe.current !== null && Math.abs(event.clientX - swipe.current) > 48) {
                dragged.current = true;
                book.current?.step(event.clientX < swipe.current ? 1 : -1);
            }
            swipe.current = null;
            if (scene()?.up(event.nativeEvent)) dragged.current = true;
        },
        onPointerCancel: (event: PointerEvent) => { swipe.current = null; scene()?.up(event.nativeEvent, true); },
        onPointerLeave: () => scene()?.leave(),
        onClickCapture: (event: { stopPropagation: () => void; preventDefault: () => void }) => {
            if (!dragged.current) return;
            dragged.current = false;
            event.stopPropagation();
            event.preventDefault();
        },
        // The buttons over the page only serve the keyboard; a pointer hits what is really printed under it.
        onClick: (event: MouseEvent) => {
            if (!(event.target as HTMLElement).closest("button")) scene()?.tap(event.nativeEvent);
        },
    };

    const first = page === 0, last = page === TOTAL - 1;
    const current = PAGES[page];
    const shown = "design" in current ? details[current.design] : null;
    // A nearly black page has no colour to give (every channel under 0x60): the other page lights both sides.
    const glow = shown && [/^#([0-5].){3}$/.test(shown.look.poster) ? shown.look.page : shown.look.poster, shown.look.page];

    const arrow = (by: 1 | -1) => (
        <button type="button" onClick={() => book.current?.step(by)} disabled={by < 0 ? first : last} aria-label={t(by < 0 ? "Trang trước" : "Trang tiếp theo")}
            className={`absolute top-1/2 z-10 grid size-11 -translate-y-1/2 cursor-pointer place-items-center rounded-full bg-black/55 text-white/80 transition-colors hover:bg-white hover:text-black disabled:pointer-events-none disabled:opacity-0 ${by < 0 ? "left-0 max-sm:-left-3" : "right-0 max-sm:-right-3"} ${full ? "sm:mx-4" : ""} ${FOCUS}`}>
            {by < 0 ? <ChevronLeft size={26} strokeWidth={1.5} aria-hidden="true" /> : <ChevronRight size={26} strokeWidth={1.5} aria-hidden="true" />}
        </button>
    );

    const tool = (Icon: typeof X, text: string, run: () => void) => (
        <button type="button" onClick={run} aria-label={t(text)} title={t(text)} className={`pointer-events-auto inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 px-2 text-sm text-white/75 transition-colors hover:text-white ${FOCUS}`}>
            <Icon size={18} strokeWidth={1.5} aria-hidden="true" /><span className="hidden @min-[720px]:inline">{t(text)}</span>
        </button>
    );
    const cta = `${BUTTON} absolute left-1/2 z-10 max-w-full -translate-x-1/2 bg-white whitespace-nowrap text-black hover:bg-zinc-300 ${full ? "bottom-6" : "bottom-0 translate-y-[calc(100%+0.25rem)] sm:translate-y-1/2"}`;

    return (
        <section ref={shell} aria-label={`INNOIR Print Archive, ${t("catalogue hình in PET")}`} onKeyDown={keys} className={`grid ${full ? "relative size-full bg-black px-4 pt-20 pb-24" : "absolute inset-0"}`}>
            {/* Each page's colour runs on past its edge of the book, and fades out before the text beside it. */}
            <div aria-hidden="true" className="pointer-events-none absolute -inset-x-[14%] inset-y-0 opacity-80 mask-x-from-82% mask-y-from-78%">
                {(glow || ["#2b2a27", "#2b2a27"]).map((color, i) => (
                    <div key={i} style={{ backgroundColor: color }} className={`absolute inset-y-0 w-3/5 ${i ? "right-0 mask-l-from-67%" : "left-0 mask-r-from-67%"} transition-[background-color] duration-1000 motion-reduce:transition-none`} />
                ))}
            </div>

            <div className={`pointer-events-none absolute inset-x-0 z-10 flex items-center justify-between ${full ? "top-4 px-4" : "top-0 @max-[520px]:-top-24"}`}>
                <p className="text-sm text-white/75 tabular-nums">
                    {shown && "design" in current ? <><b className="text-white">{current.design + 1}</b> / {details.length}</> : first ? t("Kéo để lật, giữ để xoay") : null}
                </p>
                <div className="flex">
                    {!first && !last && tool(ArrowLeftToLine, "Trang đầu", () => jump(0))}
                    {tool(LayoutGrid, "Tất cả mẫu", () => setContents(true))}
                    {document.fullscreenEnabled && tool(full ? Minimize : Maximize, full ? "Thoát toàn màn hình" : "Toàn màn hình", toggleFull)}
                </div>
            </div>

            <div ref={stage} className={`relative select-none ${full ? "touch-none" : "touch-pan-y"}`} {...pointer}>
                <div ref={mount} aria-hidden="true" className={`absolute inset-0 transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`} />
                {!ready && <p role="status" className="absolute inset-0 grid place-items-center font-mono text-xs tracking-widest text-white/60 uppercase">{t("Đang mở sách")}</p>}
                {spots.map((spot, i) => (
                    <button key={`${page}-${i}`} type="button" onClick={() => act(spot.action)} aria-label={spot.label} style={spot.css}
                        className={`absolute focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#3b82f6] ${plain ? "" : "pointer-events-none"} ${spot.action.type === "zoom" ? "cursor-zoom-in" : "cursor-pointer"} ${spot.action.type === "zoom" ? "" : "hover:bg-[#8883] active:bg-[#8886]"}`} />
                ))}
            </div>

            {arrow(-1)}
            {arrow(1)}
            <p aria-live="polite" className="sr-only">
                {shown ? shown.name : t(first ? "Bìa" : last ? "Bìa sau" : "Tự thiết kế áo")}
            </p>

            {/* Under the book rather than printed in it: the pages stay clean and the button never tilts. */}
            {shown && !contents && (
                <button type="button" onClick={() => select(shown)} className={cta}>
                    {t(isPicked(shown) ? "Đã chọn" : "Chọn mẫu này")} <span aria-hidden="true">{isPicked(shown) ? "✓" : "→"}</span>
                </button>
            )}
            {first && !contents && <button type="button" onClick={() => book.current?.step(1)} className={cta}>{t("Lật xem mẫu")} <span aria-hidden="true">→</span></button>}
            {last && !contents && <button type="button" onClick={() => jump(0)} className={cta}>{t("Xem lại từ đầu")} <span aria-hidden="true">↺</span></button>}

            {sheet && pick && <Choice pick={pick} onRemove={() => { choose(null); setSheet(false); }} onClose={() => setSheet(false)} onContinue={() => { setSheet(false); onContinue(pick); }} />}

            {contents && (
                <div role="dialog" aria-label={t("Tất cả mẫu")} data-lenis-prevent className="absolute inset-0 z-30 overflow-y-auto overscroll-contain bg-[#0b0b0b]">
                    <div className="sticky top-0 z-10 flex h-14 items-center justify-between bg-[#0b0b0b] pr-1 pl-4 md:pr-4 md:pl-6">
                        <p className="font-mono text-xs tracking-widest uppercase">{t("Tất cả mẫu")}</p>
                        <button type="button" autoFocus onClick={() => setContents(false)} aria-label={t("Đóng mục lục")} className={ICON}><X size={24} strokeWidth={1.5} aria-hidden="true" /></button>
                    </div>
                    <ol className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 pb-10 sm:grid-cols-3 md:px-6 lg:grid-cols-5">
                        {details.map((item, i) => (
                            <li key={item.name}>
                                <button type="button" onClick={() => jump(pageOfDesign(i))} className={`group block w-full cursor-pointer text-left ${FOCUS}`}>
                                    <span className={`relative block aspect-[4/3] ${GROUND[item.ground]} ${item.ground === "dark" ? "border border-white/10" : ""}`}>
                                        {/* eslint-disable-next-line @next/next/no-img-element -- already a small preview */}
                                        <img src={thumb(item.url)} alt="" loading="lazy" className="absolute inset-0 size-full object-contain p-5 transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none" />
                                    </span>
                                    <span className="flex gap-3 py-3 text-sm leading-tight font-bold"><span className="font-mono font-normal text-white/60">{String(i + 1).padStart(2, "0")}</span>{item.name}</span>
                                </button>
                            </li>
                        ))}
                    </ol>
                </div>
            )}

            {zoom && <ZoomView key={zoom.src} zoom={zoom} onClose={() => setZoom(null)} />}
        </section>
    );
}

function Choice({ pick, onRemove, onClose, onContinue }: { pick: Pick; onRemove: () => void; onClose: () => void; onContinue: () => void }) {
    const { t } = useMarket();
    const print = findPrint(pick.id)!;

    return (
        <section aria-label={t("Mẫu đã chọn")} className="absolute inset-x-0 bottom-0 z-20 max-h-full overflow-y-auto border-t border-white/20 bg-[#0b0b0b] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-24px_60px_#0009] motion-safe:animate-[catalogue-sheet_0.35s_cubic-bezier(0.2,0.8,0.2,1)] md:inset-x-auto md:right-6 md:bottom-6 md:w-[26rem] md:border md:p-5">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p role="status" className="font-mono text-xs tracking-widest text-white/70 uppercase">✓ {t("Đã chọn")}</p>
                    <h2 className="mt-1 font-sans! text-lg leading-snug font-extrabold! tracking-normal!">{print.name}</h2>
                </div>
                <button type="button" autoFocus onClick={onClose} aria-label={t("Thu gọn")} className={`${ICON} -mt-2 -mr-2 shrink-0`}><X size={22} strokeWidth={1.5} aria-hidden="true" /></button>
            </div>
            <div className={`mt-3 grid h-24 place-items-center border border-white/10 p-3 md:h-32 ${GROUND[print.ground]}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- already a small preview */}
                <img src={thumb(print.front)} alt="" className="max-h-18 max-w-full object-contain md:max-h-26" />
            </div>
            <button type="button" onClick={onContinue} className={`${BUTTON} mt-4 w-full bg-white text-black hover:bg-zinc-300`}>{t("Tiếp tục thiết kế áo")}</button>
            <div className="mt-2 flex items-center justify-between gap-4 text-sm">
                <button type="button" onClick={onRemove} className={`min-h-11 cursor-pointer text-white/70 underline underline-offset-4 hover:text-white ${FOCUS}`}>{t("Bỏ chọn")}</button>
            </div>
        </section>
    );
}

function ZoomView({ zoom, onClose }: { zoom: Zoom; onClose: () => void }) {
    const { t } = useMarket();
    const [ground, setGround] = useState(zoom.ground);
    const [close, setClose] = useState(false);
    const frame = useRef<HTMLDivElement>(null);
    const aim = useRef({ x: 0.5, y: 0.5 });
    const dark = ground === "dark";

    useEffect(() => {
        const box = frame.current!;
        if (!close) return;
        box.scrollLeft = aim.current.x * box.scrollWidth - box.clientWidth / 2;
        box.scrollTop = aim.current.y * box.scrollHeight - box.clientHeight / 2;
    }, [close]);

    return (
        <div role="dialog" aria-label={zoom.label} className={`absolute inset-0 z-40 grid grid-rows-[auto_minmax(0,1fr)] transition-colors duration-300 ${dark ? "bg-[#101010] text-white" : "bg-[#f2eee4] text-black"}`}>
            <div className="flex h-14 items-center justify-between pr-1 pl-4 md:pr-4 md:pl-6">
                <p className="font-mono text-xs tracking-wide">{zoom.label}</p>
                <div className="flex">
                    <button type="button" onClick={() => setGround(dark ? "light" : "dark")} aria-label={t(dark ? "Xem trên nền trắng" : "Xem trên nền đen")} title={t(dark ? "Xem trên nền trắng" : "Xem trên nền đen")} className="grid size-11 cursor-pointer place-items-center focus-visible:outline-2 focus-visible:outline-current"><Contrast size={20} strokeWidth={1.5} aria-hidden="true" /></button>
                    <button type="button" autoFocus onClick={onClose} aria-label={t("Đóng ảnh")} className="grid size-11 cursor-pointer place-items-center focus-visible:outline-2 focus-visible:outline-current"><X size={24} strokeWidth={1.5} aria-hidden="true" /></button>
                </div>
            </div>
            <div ref={frame} data-lenis-prevent className="overflow-auto overscroll-contain">
                <button type="button" aria-label={t(close ? "Thu nhỏ" : "Phóng to")}
                    onClick={event => {
                        const box = event.currentTarget.getBoundingClientRect();
                        // Keyboard clicks have no position: they zoom to the middle.
                        aim.current = event.detail ? { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height } : { x: 0.5, y: 0.5 };
                        setClose(!close);
                    }}
                    className={`grid place-items-center p-4 md:p-8 ${close ? "h-[220%] w-[220%] cursor-zoom-out" : "size-full cursor-zoom-in"}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- catalogue preview, shown whole */}
                    <img src={zoom.src} alt={zoom.label} className="size-full min-h-0 object-contain" />
                </button>
            </div>
        </div>
    );
}
