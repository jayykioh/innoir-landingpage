"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useLenis } from "lenis/react";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Contrast, LayoutGrid, Maximize, Minimize, X } from "lucide-react";
import { useMarket } from "@/components/Market";
import { findPrint, petDesigns, thumb, type Ground, type Pick, type PickSide } from "@/data/printing";
import { buildOpenings, buildPages, folio, folioCount, openingOf, pageOfDesign } from "@/lib/printing/book";
import { siteConfig } from "@/lib/site";
import type BookScene from "./BookScene";
import { loadFonts, PageStore, RATIO, type Action, type Hotspot } from "./pageArt";

const PAGES = buildPages(petDesigns.length);
const TOTAL = PAGES.length;
/** Heights of the bars above and below the book: a turning page may rise behind them. */
const HEADROOM = 56;
const FOOTROOM = 64;
const MEMORY = "innoir-catalogue";
const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const ICON = `grid size-11 cursor-pointer place-items-center text-white/70 transition-colors hover:text-white ${FOCUS}`;
const BUTTON = `inline-flex min-h-12 cursor-pointer items-center justify-center gap-3 px-5 text-sm font-bold uppercase tracking-wide transition-colors ${FOCUS}`;
const CHIP = "relative flex min-h-11 cursor-pointer items-center border border-white/25 px-4 text-sm text-white transition-colors hover:border-white has-checked:border-white has-checked:bg-white has-checked:text-black has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white";
const RADIO = "absolute inset-0 cursor-pointer opacity-0";
const GROUND: Record<Ground, string> = { light: "bg-[#f2eee4]", dark: "bg-[#101010]" };
const SIDE_LABEL: Record<PickSide, string> = { front: "Mặt trước", back: "Mặt sau", both: "Cả hai mặt" };

type Memory = { page: number; pick: Pick | null };
let memory: Memory | null = null;
/** The page and the choice survive closing the book, and a reload within the same tab. */
function recall(): Memory {
    if (memory) return memory;
    memory = { page: 0, pick: null };
    try {
        const saved = JSON.parse(sessionStorage.getItem(MEMORY) ?? "null");
        if (Number.isInteger(saved?.page) && saved.page >= 0 && saved.page < TOTAL) memory.page = saved.page;
        if (findPrint(saved?.pick?.id) && saved.pick.side in SIDE_LABEL) memory.pick = saved.pick;
    } catch { /* Storage may be blocked in private browsing. */ }
    return memory;
}
function remember(patch: Partial<Memory>) {
    memory = { ...recall(), ...patch };
    try { sessionStorage.setItem(MEMORY, JSON.stringify(memory)); } catch { /* Kept in memory. */ }
}

type Props = {
    /** Design to open at; without it the book opens where it was left. */
    design?: number | null;
    onClose: () => void;
    onContinue: (pick: Pick | null) => void;
};
type Zoom = { src: string; ground: Ground; label: string };
type Placed = Hotspot & { css: { left: number; top: number; width: number; height: number } };

export default function Catalogue({ design = null, onClose, onContinue }: Props) {
    const { t, market } = useMarket();
    const lenis = useLenis();
    const dialog = useRef<HTMLDialogElement>(null);
    const shell = useRef<HTMLDivElement>(null);
    const stage = useRef<HTMLDivElement>(null);
    const mount = useRef<HTMLDivElement>(null);
    const book = useRef<{ go: (at: number) => void; step: (by: 1 | -1) => void; scene: BookScene | null; store: PageStore } | null>(null);
    const dragged = useRef(false);

    const [page, setPage] = useState(() => (design === null ? recall().page : pageOfDesign(design)));
    const pageRef = useRef(page);
    const [single, setSingle] = useState<boolean | null>(null);
    const [plain, setPlain] = useState(false);
    const [ready, setReady] = useState(false);
    const [spots, setSpots] = useState<Placed[]>([]);
    const [pick, setPick] = useState<Pick | null>(() => recall().pick);
    const pickRef = useRef(pick);
    const [sheet, setSheet] = useState(false);
    const [contents, setContents] = useState(false);
    const [zoom, setZoom] = useState<Zoom | null>(null);
    const [full, setFull] = useState(false);

    useEffect(() => {
        const element = dialog.current!;
        element.showModal();
        lenis?.stop(); // the page must not scroll behind the book
        return () => {
            element.close();
            lenis?.start();
        };
    }, [lenis]);

    useEffect(() => {
        const watch = new ResizeObserver(([{ contentRect: { width, height } }]) => setSingle(width < 700 || width / height < 1.1));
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
        const ratio = Math.min(devicePixelRatio, 2);
        let cancelled = false;
        let clean = () => {};

        (async () => {
            const [module] = await Promise.all([
                plain ? null : import("./BookScene").catch(() => null),
                loadFonts(`${petDesigns.map(item => item.name).join("")}${translate.current("Mỗi hình in là một phần trong kho thiết kế của INNOIR.")}`),
            ]);
            if (cancelled) return;

            const width = area.clientWidth, height = area.clientHeight;
            const pageWidth = Math.min(height / RATIO, width / (single ? 1 : 2));
            const scale = Math.min(Math.max((pageWidth * ratio * 1.1) / 1000, 0.8), 1.7);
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
            const store = new PageStore({ pages: PAGES, scale, single, t: text => translate.current(text), picked: pickRef.current?.id ?? null }, index => {
                scene?.redrawn(index);
                place(); // pictures give the hotspots their real size
            });
            const rest = (to: number) => {
                at = to;
                resting = true;
                const index = openings[to].left ?? openings[to].right ?? 0;
                pageRef.current = to === 1 && !single ? 2 : index;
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
                    });
                    holder.append(canvas);
                } catch {
                    setPlain(true);
                    return;
                }
            }
            if (scene) {
                const live = scene;
                book.current = { scene: live, store, go: to => live.go(to), step: by => live.step(by) };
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
                book.current = { scene: null, store, go, step: by => go(at + by) };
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
    }, [single, plain, locale]);

    const choose = useCallback((next: Pick | null) => {
        pickRef.current = next;
        setPick(next);
        remember({ pick: next });
        book.current?.store.pick(next?.id ?? null);
    }, []);

    const jump = (target: number) => {
        setContents(false);
        setZoom(null);
        setSheet(false);
        book.current?.go(openingOf(buildOpenings(TOTAL, Boolean(single)), target));
    };

    const act = (action: Action) => {
        if (action.type === "goto") jump(action.page);
        if (action.type === "zoom") setZoom(action);
        if (action.type === "own") onContinue(null);
        if (action.type === "select") {
            const current = pick && petDesigns.find(item => item.id === action.id && [item, ...(item.variants ?? [])].some(print => print.id === pick.id));
            if (!current) choose({ id: action.id, side: findPrint(action.id)?.back ? "both" : "front" });
            setSheet(true);
        }
    };

    const toggleFull = () => {
        if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
        else shell.current?.requestFullscreen().catch(() => {});
    };

    const back = () => {
        if (zoom) setZoom(null);
        else if (contents) setContents(false);
        else if (sheet) setSheet(false);
        else onClose();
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
            const onButton = (event.target as HTMLElement).closest("button");
            if (!scene() && swipe.current !== null && Math.abs(event.clientX - swipe.current) > 48) {
                dragged.current = true;
                book.current?.step(event.clientX < swipe.current ? 1 : -1);
            }
            swipe.current = null;
            // A tap on a printed button belongs to the button, not to the page under it.
            scene()?.up(event.nativeEvent, Boolean(onButton) && !dragged.current);
        },
        onPointerCancel: (event: PointerEvent) => { swipe.current = null; scene()?.up(event.nativeEvent, true); },
        onPointerLeave: () => scene()?.leave(),
        onClickCapture: (event: { stopPropagation: () => void; preventDefault: () => void }) => {
            if (!dragged.current) return;
            dragged.current = false;
            event.stopPropagation();
            event.preventDefault();
        },
    };

    // Page numbers come from the pages themselves.
    const openings = buildOpenings(TOTAL, Boolean(single));
    const opening = openings[openingOf(openings, page)];
    const count = String(folioCount(TOTAL)).padStart(2, "0");
    const numbers = [opening.left, opening.right].flatMap(index => (index === null ? [] : folio(index, TOTAL) ?? [])).map(n => String(n).padStart(2, "0"));
    const first = page === 0, last = page === TOTAL - 1;
    const current = PAGES[page];
    const shown = "design" in current ? petDesigns[current.design] : null;

    const arrow = (by: 1 | -1, className: string, icon: ReactNode) => (
        <button type="button" onClick={() => book.current?.step(by)} disabled={by < 0 ? first : last}
            aria-label={t(by < 0 ? "Trang trước" : "Trang tiếp theo")} className={`${className} cursor-pointer transition-colors disabled:pointer-events-none disabled:opacity-20 ${FOCUS}`}>
            {icon}
        </button>
    );

    return (
        <dialog
            ref={dialog}
            onCancel={event => { event.preventDefault(); back(); }}
            onClose={() => { if (!dialog.current?.open) onClose(); }}
            onKeyDown={keys}
            aria-label={`INNOIR Print Archive, ${t("catalogue hình in PET")}`}
            className="m-0 h-dvh max-h-none w-screen max-w-none overflow-hidden bg-transparent p-0 text-white backdrop:bg-black"
        >
            <div ref={shell} className="relative grid size-full grid-rows-[auto_minmax(0,1fr)_auto] bg-[radial-gradient(90%_80%_at_36%_28%,#3a3a39_0%,#1d1d1d_48%,#0b0b0b_100%)] motion-safe:animate-[catalogue-in_0.5s_ease-out]">
                <div className="z-10 flex h-14 items-center justify-between pr-1 pl-4 md:pr-4 md:pl-6">
                    <p className="font-mono text-xs tracking-widest text-white/80 uppercase">INNOIR® / Print Archive</p>
                    <div className="flex">
                        <button type="button" onClick={() => setContents(true)} aria-label={t("Mục lục")} title={t("Mục lục")} className={ICON}><LayoutGrid size={20} strokeWidth={1.5} aria-hidden="true" /></button>
                        {typeof document !== "undefined" && document.fullscreenEnabled && (
                            <button type="button" onClick={toggleFull} aria-label={t(full ? "Thoát toàn màn hình" : "Toàn màn hình")} title={t(full ? "Thoát toàn màn hình" : "Toàn màn hình")} className={ICON}>
                                {full ? <Minimize size={20} strokeWidth={1.5} aria-hidden="true" /> : <Maximize size={20} strokeWidth={1.5} aria-hidden="true" />}
                            </button>
                        )}
                        <button type="button" onClick={onClose} aria-label={t("Đóng catalogue")} title={t("Đóng catalogue")} className={ICON}><X size={24} strokeWidth={1.5} aria-hidden="true" /></button>
                    </div>
                </div>

                <div ref={stage} className="relative touch-none select-none" {...pointer}>
                    <div ref={mount} aria-hidden="true" className={`absolute inset-0 transition-opacity duration-500 ${ready ? "opacity-100" : "opacity-0"}`} />
                    {!ready && <p role="status" className="absolute inset-0 grid place-items-center font-mono text-xs tracking-widest text-white/60 uppercase">{t("Đang mở sách")}</p>}
                    {spots.map((spot, i) => (
                        <button key={`${page}-${i}`} type="button" onClick={() => act(spot.action)} aria-label={spot.label} style={spot.css}
                            className={`absolute focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#3b82f6] ${spot.action.type === "zoom" ? "cursor-zoom-in" : "cursor-pointer"} ${spot.action.type === "zoom" ? "" : "hover:bg-[#8883] active:bg-[#8886]"}`} />
                    ))}
                    {single === false && (
                        <>
                            {arrow(-1, "absolute top-1/2 left-3 z-10 grid size-12 -translate-y-1/2 place-items-center border border-white/15 bg-black/45 text-white/80 backdrop-blur-sm hover:border-white hover:text-white", <ChevronLeft size={26} strokeWidth={1.25} aria-hidden="true" />)}
                            {arrow(1, "absolute top-1/2 right-3 z-10 grid size-12 -translate-y-1/2 place-items-center border border-white/15 bg-black/45 text-white/80 backdrop-blur-sm hover:border-white hover:text-white", <ChevronRight size={26} strokeWidth={1.25} aria-hidden="true" />)}
                        </>
                    )}
                </div>

                <div className="z-10 flex h-16 items-center justify-center gap-1 px-2 max-sm:has-[[data-pick]]:justify-between sm:gap-4 pb-[env(safe-area-inset-bottom)]">
                    {arrow(-1, "grid size-12 place-items-center text-white/70 hover:text-white", <ArrowLeft size={20} strokeWidth={1.5} aria-hidden="true" />)}
                    <p aria-live="polite" className="min-w-28 text-center sm:min-w-44 font-mono text-sm tracking-widest text-white/85 tabular-nums">
                        {numbers.length ? `${numbers.join(" — ")} / ${count}` : t(last ? "Bìa sau" : "Bìa")}
                        {shown && <span className="sr-only">: {shown.id} {shown.name}</span>}
                    </p>
                    {arrow(1, "grid size-12 place-items-center text-white/70 hover:text-white", <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" />)}
                    {pick && !sheet && (
                        <button type="button" data-pick onClick={() => setSheet(true)} className={`cursor-pointer border border-white/30 bg-black/60 px-3 py-2.5 font-mono text-xs tracking-wide hover:border-white sm:absolute sm:right-6 ${FOCUS}`}>
                            ✓ {pick.id}
                        </button>
                    )}
                </div>

                {sheet && pick && <Choice pick={pick} onPick={choose} onClose={() => setSheet(false)} onContinue={() => onContinue(pick)} />}

                {contents && (
                    <div role="dialog" aria-label={t("Mục lục")} data-lenis-prevent className="absolute inset-0 z-30 overflow-y-auto overscroll-contain bg-[#0b0b0b]">
                        <div className="sticky top-0 z-10 flex h-14 items-center justify-between bg-[#0b0b0b] pr-1 pl-4 md:pr-4 md:pl-6">
                            <p className="font-mono text-xs tracking-widest uppercase">{t("Mục lục")}</p>
                            <button type="button" autoFocus onClick={() => setContents(false)} aria-label={t("Đóng mục lục")} className={ICON}><X size={24} strokeWidth={1.5} aria-hidden="true" /></button>
                        </div>
                        <ol className="grid grid-cols-2 gap-x-3 gap-y-2 px-4 pb-10 sm:grid-cols-3 md:px-6 lg:grid-cols-5">
                            {petDesigns.map((item, i) => (
                                <li key={item.id}>
                                    <button type="button" onClick={() => jump(pageOfDesign(i))} className={`group block w-full cursor-pointer text-left ${FOCUS}`}>
                                        <span className={`relative block aspect-[4/3] ${GROUND[item.ground]} ${item.ground === "dark" ? "border border-white/10" : ""}`}>
                                            {/* eslint-disable-next-line @next/next/no-img-element -- already a small preview */}
                                            <img src={thumb(item[item.lead ?? "front"] ?? item.front)} alt="" loading="lazy" className="absolute inset-0 size-full object-contain p-5 transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transition-none" />
                                        </span>
                                        <span className="flex gap-3 py-3 text-sm leading-tight font-bold"><span className="font-mono font-normal text-white/60">{String(i + 1).padStart(2, "0")}</span>{item.name}</span>
                                    </button>
                                </li>
                            ))}
                        </ol>
                    </div>
                )}

                {zoom && <ZoomView key={zoom.src} zoom={zoom} onClose={() => setZoom(null)} />}
            </div>
        </dialog>
    );
}

function Choice({ pick, onPick, onClose, onContinue }: { pick: Pick; onPick: (pick: Pick | null) => void; onClose: () => void; onContinue: () => void }) {
    const { t } = useMarket();
    const print = findPrint(pick.id)!;
    const versions = petDesigns.filter(item => [item, ...(item.variants ?? [])].some(version => version.id === pick.id)).flatMap(item => [item, ...(item.variants ?? [])]);
    const sides: PickSide[] = print.back ? ["both", "front", "back"] : ["front"];
    const faces = (["front", "back"] as const).filter(side => print[side] && (pick.side === side || pick.side === "both"));
    const message = `${t("Chào INNOIR, mình thích mẫu in này:")} ${print.id} ${print.name} (${t(SIDE_LABEL[pick.side])})`;

    return (
        <section aria-label={t("Mẫu đã chọn")} className="absolute inset-x-0 bottom-0 z-20 max-h-full overflow-y-auto border-t border-white/20 bg-[#0b0b0b] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-[0_-24px_60px_#0009] motion-safe:animate-[catalogue-sheet_0.35s_cubic-bezier(0.2,0.8,0.2,1)] md:inset-x-auto md:right-6 md:bottom-6 md:w-[26rem] md:border md:p-5">
            <div className="flex items-start justify-between gap-4">
                <div>
                    <p role="status" className="font-mono text-xs tracking-widest text-white/70 uppercase">✓ {t("Đã chọn")}</p>
                    <h2 className="mt-1 font-sans! text-lg leading-snug font-extrabold! tracking-normal!">{print.name}</h2>
                    <p className="font-mono text-sm text-white/70">{print.id}</p>
                </div>
                <button type="button" autoFocus onClick={onClose} aria-label={t("Thu gọn")} className={`${ICON} -mt-2 -mr-2 shrink-0`}><X size={22} strokeWidth={1.5} aria-hidden="true" /></button>
            </div>
            <div className="mt-3 flex gap-2">
                {faces.map(side => (
                    <span key={side} className={`grid h-24 flex-1 place-items-center border border-white/10 p-3 md:h-32 ${GROUND[print.ground]}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element -- already a small preview */}
                        <img src={thumb(print[side]!)} alt={t(SIDE_LABEL[side])} className="max-h-18 max-w-full object-contain md:max-h-26" />
                    </span>
                ))}
            </div>
            {versions.length > 1 && (
                <fieldset className="mt-4">
                    <legend className="text-sm text-white/70">{t("Phiên bản")}</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {versions.map(version => (
                            <label key={version.id} className={CHIP}>
                                <input type="radio" name="catalogue-version" className={RADIO} checked={pick.id === version.id} onChange={() => onPick({ id: version.id, side: version.back ? "both" : "front" })} />
                                {version.id}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
            {sides.length > 1 && (
                <fieldset className="mt-4">
                    <legend className="text-sm text-white/70">{t("Mặt in")}</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                        {sides.map(side => (
                            <label key={side} className={CHIP}>
                                <input type="radio" name="catalogue-side" className={RADIO} checked={pick.side === side} onChange={() => onPick({ ...pick, side })} />
                                {t(SIDE_LABEL[side])}
                            </label>
                        ))}
                    </div>
                </fieldset>
            )}
            <button type="button" onClick={onContinue} className={`${BUTTON} mt-4 w-full bg-white text-black hover:bg-zinc-300`}>{t("Tiếp tục thiết kế áo")}</button>
            <div className="mt-2 flex items-center justify-between gap-4 text-sm">
                <a href={`${siteConfig.social.whatsapp.url}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer" className={`flex min-h-11 items-center underline underline-offset-4 ${FOCUS}`}>{t("Gửi mã mẫu cho shop")}</a>
                <button type="button" onClick={() => { onPick(null); onClose(); }} className={`min-h-11 cursor-pointer text-white/70 underline underline-offset-4 hover:text-white ${FOCUS}`}>{t("Bỏ chọn")}</button>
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
