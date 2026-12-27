"use client";

import { useEffect, useImperativeHandle, useReducer, useRef, useState, type Ref } from "react";
import { AlignHorizontalJustifyCenter, BringToFront, Copy, Download, FileDown, FlipHorizontal2, FlipVertical2, Keyboard, Minus, Plus, Redo2, RotateCw, SendToBack, Trash2, Undo2, Upload } from "lucide-react";
import { Price, T, useMarket } from "@/components/Market";
import { details, findPrint, garments, MAX_PER_SIZE, placements, policy, pricing, thumb, upload, type Ground, type Pick, type Side } from "@/data/printing";
import { readDesign } from "@/lib/printing/design";
import { clampTransform, type Transform } from "@/lib/printing/geometry";
import { step, type History, type Step } from "@/lib/printing/history";
import { cm, placementOf, printSize, saveDesign, saveMockup, shrink, type Layer } from "./tee";
import type { StageApi } from "./TeeScene";
import TeeStage from "./TeeStage";

const SIDES: Side[] = ["right", "front", "back", "left"];
const SIDE_LABEL = { front: "Mặt trước", back: "Mặt sau", left: "Tay trái", right: "Tay phải" };
const SHORTCUTS = [
    ["Ctrl Z", "Hoàn tác"], ["Ctrl Shift Z", "Làm lại"], ["Ctrl C / X / V", "Chép, cắt, dán (dán được cả ảnh)"], ["Ctrl D", "Nhân đôi"], ["Alt + kéo", "Kéo ra một bản nữa"],
    ["Shift + kéo", "Kéo thẳng, xoay từng 15°"], ["Alt + kéo góc", "Phóng từ tâm"], ["Ctrl + kéo", "Không hít vào giữa"], ["← ↑ ↓ →", "Nhích 2 mm, thêm Shift: 1 cm"],
    ["Shift H / V", "Lật ngang, lật dọc"], ["Ctrl ] / [", "Đưa lên trên, xuống dưới"], ["Delete", "Xóa thiết kế"], ["Esc", "Bỏ chọn"],
];
const TABS = [["print", "Hình in"], ["tee", "Áo"], ["size", "Size"]] as const;
type Tab = (typeof TABS)[number][0];

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const BUTTON = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-4 text-sm font-semibold transition-colors ${FOCUS} disabled:cursor-not-allowed disabled:opacity-40`;
const PRIMARY = `${BUTTON} bg-white text-black hover:bg-zinc-300`;
const SECONDARY = `${BUTTON} border border-white/25 text-white hover:border-white`;
const OPTION = "relative flex min-h-11 cursor-pointer items-center gap-2 border border-white/25 px-4 text-sm text-white transition-colors hover:border-white has-checked:border-white has-checked:bg-white has-checked:text-black has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white";
const RADIO = "absolute inset-0 cursor-pointer opacity-0";

type Source = { name: string; url: string; ground?: Ground; side: Side; placementId?: string; transform?: Transform; flipX?: boolean; flipY?: boolean };

/** The bench under the book: the tee on the left, one group of choices at a time on the right, the order along the bottom. */
export default function PrintingCustomizer({ addRef }: { addRef?: Ref<(pick: Pick) => void> }) {
    const { t } = useMarket();
    const [tab, setTab] = useState<Tab>("print");
    const [garmentId, setGarmentId] = useState("oversized");
    const [colorId, setColorId] = useState("white");
    const choseColor = useRef(false);
    const [side, setSide] = useState<Side>("front");
    const [history, dispatch] = useReducer(step as (state: History<Layer[]>, action: Step<Layer[]>) => History<Layer[]>, { past: [], now: [], future: [] });
    const layers = history.now;
    const edit = (make: (layers: Layer[]) => Layer[], tag?: string) => dispatch({ type: "edit", make, tag });
    const [selected, setSelected] = useState<number>();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const stage = useRef<StageApi>(null);
    const section = useRef<HTMLElement>(null);
    const touched = useRef(false);
    const copied = useRef<Layer>(null);
    const nextId = useRef(0);
    const fromBook = useRef<number[]>([]);
    const urls = useRef(new Set<string>());
    useEffect(() => {
        const files = urls.current;
        return () => files.forEach(url => URL.revokeObjectURL(url));
    }, []);

    const garment = garments.find(item => item.id === garmentId)!;
    const color = garment.colors.find(item => item.id === colorId) ?? garment.colors[0];
    const shirt = { garment, color, layers };
    const current = layers.find(item => item.id === selected);
    const size = current && printSize(current);
    const ordered = garment.sizes.filter(size => quantities[size]);
    const quantity = ordered.reduce((sum, size) => sum + quantities[size], 0);
    const priced = pricing.garmentIds.includes(garmentId);
    const glow = details.find(item => item.name === (current ?? layers.at(-1))?.name)?.look.page ?? "#6d6a62";
    const show = (next: Side) => { setSide(next); stage.current?.face(next); };
    const setQuantity = (size: string, value: number) =>
        setQuantities(prev => ({ ...prev, [size]: Math.min(Math.max(Number.isFinite(value) ? Math.trunc(value) : 0, 0), MAX_PER_SIZE) }));

    /** Puts prints on the tee; `replaced` are layers they take the place of. */
    async function add(sources: Source[], replaced: number[] = []) {
        if (!sources.length) return [];
        setError("");
        setBusy(true);
        const kept = layers.filter(item => !replaced.includes(item.id));
        try {
            const loaded = await Promise.all(sources.map(async source => {
                const image = new Image();
                image.src = source.url;
                await image.decode();
                if (image.naturalWidth * image.naturalHeight > upload.maxPixels) throw new RangeError();
                const placement = source.placementId ? placementOf(source.placementId) : placements.find(item => item.side === source.side && item.enabled)!;
                const count = kept.filter(item => item.side === source.side).length;
                const initial = source.transform ?? (count ? { x: .5, y: .75, s: .45, r: 0 } : placement.initial);
                const transform = clampTransform(placement.area, image.naturalWidth / image.naturalHeight, initial);
                return { id: ++nextId.current, name: source.name, image, picture: shrink(image), side: source.side, placementId: placement.id, transform, flipX: source.flipX, flipY: source.flipY };
            }));
            if (!choseColor.current && !kept.length && sources[0].ground) setColorId(sources[0].ground === "dark" ? "black" : "white");
            edit(prev => [...prev.filter(item => !replaced.includes(item.id)), ...loaded]);
            show(loaded[0].side);
            setSelected(loaded[0].id);
            return loaded.map(item => item.id);
        } catch (err) {
            sources.forEach(({ url }) => { if (urls.current.delete(url)) URL.revokeObjectURL(url); });
            setError(err instanceof RangeError ? "Ảnh có độ phân giải quá lớn để xem trước." : "Không đọc được ảnh này. Thử xuất lại file.");
            return replaced;
        } finally {
            setBusy(false);
        }
    }

    function addFile(file?: File) {
        if (!file) return;
        if (file.name.endsWith(".json")) return void openDesign(file);
        if (!(upload.accept as readonly string[]).includes(file.type)) return setError("Chỉ nhận file PNG, JPG hoặc WEBP.");
        if (file.size > upload.maxBytes) return setError(`File quá lớn. Tối đa ${upload.maxBytes / 1024 / 1024} MB.`);
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        void add([{ name: file.name, url, side }]);
    }

    /** Brings back a design saved with "Lưu file in", in place of the one on the tee. */
    async function openDesign(file: File) {
        const design = readDesign(await file.text());
        if (!design) return setError("Không đọc được file thiết kế này.");
        choseColor.current = true;
        setGarmentId(design.garment);
        setColorId(design.color);
        setQuantities(design.sizes);
        await add(design.prints.map(print => ({ name: print.name, url: print.art, side: print.side, placementId: print.placement, transform: print.transform, flipX: print.flipX, flipY: print.flipY })), layers.map(item => item.id));
    }

    /** A print chosen in the book takes the place of the one chosen there before. */
    async function addPick(pick: Pick) {
        const print = findPrint(pick.id);
        if (!print) return;
        setTab("print");
        fromBook.current = await add((["front", "back"] as const).flatMap(face => print[face] && (face === pick.side || pick.side === "both")
            ? [{ side: face, url: print[face]!, name: print.name, ground: print.ground }] : []), fromBook.current);
    }
    useImperativeHandle(addRef, () => addPick);

    const fitted = ({ image }: Layer, placementId: string, next: Transform) => clampTransform(placementOf(placementId).area, image.naturalWidth / image.naturalHeight, next);
    const change = (id: number, transform: Transform, tag?: string) => edit(prev => prev.map(item => item.id === id ? { ...item, transform } : item), tag);
    // Pictures stay in memory until the page is left, so that undo can bring them back.
    const remove = (layer: Layer) => edit(prev => prev.filter(item => item.id !== layer.id));

    /** Puts another one on the tee: moved a little (`shift`, in cm) on its own side, or in the usual place at the same size on another. */
    function copy(layer: Layer, shift = 0, to = layer.side) {
        const { transform: from } = layer, { area } = placementOf(layer.placementId);
        const placement = to === layer.side ? placementOf(layer.placementId) : placements.find(item => item.side === to && item.enabled)!;
        const next = to === layer.side ? { ...from, x: from.x + shift / area.w, y: from.y + shift / area.h } : { ...placement.initial, r: from.r, s: (from.s * area.w) / placement.area.w };
        const twin = { ...layer, id: ++nextId.current, side: to, placementId: placement.id, transform: fitted(layer, placement.id, next) };
        edit(prev => [...prev, twin]);
        setSelected(twin.id);
        return twin;
    }

    /** Moves a print over (1) or under (-1) the next one on its side. */
    const restack = (layer: Layer, by: 1 | -1) => edit(prev => {
        const same = prev.filter(item => item.side === layer.side), other = same[same.findIndex(item => item.id === layer.id) + by];
        return other ? prev.map(item => item.id === layer.id ? other : item.id === other.id ? prev.find(it => it.id === layer.id)! : item) : prev;
    });
    const turn = (layer: Layer) => change(layer.id, fitted(layer, layer.placementId, { ...layer.transform, r: layer.transform.r + 90 }));
    /** Mirrors a print as it is seen: one that leans to the left then leans to the right. */
    const flip = (layer: Layer, axis: "flipX" | "flipY") => edit(prev => prev.map(item => item.id === layer.id
        ? { ...item, [axis]: !item[axis], transform: { ...item.transform, r: -item.transform.r } } : item));
    const nudge = (layer: Layer, x: number, y: number) => {
        const { area } = placementOf(layer.placementId), from = layer.transform;
        change(layer.id, fitted(layer, layer.placementId, { ...from, x: from.x + x / area.w, y: from.y + y / area.h }), `nudge ${layer.id}`);
    };

    // The keys everyone knows from other editors, while the editor is what the customer last touched.
    useEffect(() => {
        const mine = (target: EventTarget | null) => {
            const focus = document.activeElement, box = section.current!.getBoundingClientRect();
            const typing = target instanceof Element && target.closest("input:not([type=radio], [type=file]), textarea, select, [contenteditable]");
            return !typing && box.bottom > 0 && box.top < innerHeight && (section.current!.contains(focus) || (touched.current && focus === document.body));
        };
        const down = (event: PointerEvent) => { touched.current = section.current!.contains(event.target as Node); };
        const key = (event: KeyboardEvent) => {
            if (event.defaultPrevented || !mine(event.target)) return;
            const run = (action?: () => void) => { if (action) { event.preventDefault(); action(); } };
            const step = event.shiftKey ? 1 : 0.2, layer = current;
            if (event.ctrlKey || event.metaKey) {
                if (event.altKey) return;
                const name = event.key.toLowerCase();
                if (name === "z") return run(() => dispatch({ type: event.shiftKey ? "redo" : "undo" }));
                if (name === "y") return run(() => dispatch({ type: "redo" }));
                if (!layer) return;
                if (name === "d") return run(() => copy(layer, 1.5));
                if (event.code === "BracketRight") return run(() => restack(layer, 1));
                if (event.code === "BracketLeft") return run(() => restack(layer, -1));
                return;
            }
            if (!layer) return;
            if (event.key === "Delete" || event.key === "Backspace") return run(() => remove(layer));
            if (event.shiftKey && event.code === "KeyH") return run(() => flip(layer, "flipX"));
            if (event.shiftKey && event.code === "KeyV") return run(() => flip(layer, "flipY"));
            if (event.key === "Escape") return run(() => setSelected(undefined));
            if (event.target instanceof Element && event.target.closest("input, [role=tablist]")) return; // the arrows choose there
            const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[event.key];
            if (move) run(() => nudge(layer, move[0], move[1]));
        };
        const clip = (event: ClipboardEvent) => {
            if (!mine(event.target)) return;
            if (event.type === "paste") {
                const file = event.clipboardData?.files[0], held = copied.current;
                if (file) addFile(file);
                else if (held && event.clipboardData?.getData("text/plain") === held.name) copied.current = copy(held, 1.5, side);
                else return;
            } else {
                if (!current || !getSelection()?.isCollapsed) return;
                copied.current = current;
                event.clipboardData?.setData("text/plain", current.name); // tells a later paste that this is the newest thing copied
                if (event.type === "cut") remove(current);
            }
            event.preventDefault();
        };
        const clips = ["copy", "cut", "paste"] as const;
        addEventListener("pointerdown", down, true);
        addEventListener("keydown", key);
        clips.forEach(name => document.addEventListener(name, clip));
        return () => {
            removeEventListener("pointerdown", down, true);
            removeEventListener("keydown", key);
            clips.forEach(name => document.removeEventListener(name, clip));
        };
    });

    async function save(what: "picture" | "design") {
        setError("");
        setBusy(true);
        try {
            if (what === "design") await saveDesign(shirt, Object.fromEntries(ordered.map(size => [size, quantities[size]])));
            else await saveMockup(shirt, stage.current!.shoot, { front: t(SIDE_LABEL.front), back: t(SIDE_LABEL.back), left: t(SIDE_LABEL.left), right: t(SIDE_LABEL.right) },
                [t(garment.label), t(color.label), ...ordered.map(size => size + " × " + quantities[size])].join("   ·   "));
        } catch {
            setError(what === "design" ? "Không lưu được file in. Vui lòng thử lại." : "Không lưu được ảnh PNG. Vui lòng thử lại.");
        } finally {
            setBusy(false);
        }
    }

    const panels = {
        print: (
            <>
                <label className={`${SECONDARY} w-full has-focus-visible:outline-2`}
                    onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); addFile(event.dataTransfer.files[0]); }}>
                    <Upload size={16} aria-hidden="true" /><T text="Tải ảnh của bạn lên" />
                    <input type="file" disabled={busy} accept={[...upload.accept, ".json"].join(",")} className="sr-only"
                        onChange={event => { addFile(event.target.files?.[0]); event.target.value = ""; }} />
                </label>
                {layers.length > 0 && (
                    <div className="mt-4">
                        {layers.toReversed().map(item => (
                            <div key={item.id} className={`flex items-center border-l-2 pl-3 ${item === current ? "border-white" : "border-transparent text-white/60"}`}>
                                <button type="button" aria-pressed={item === current} onClick={() => { setSelected(item.id); show(item.side); }} className={`flex min-h-11 min-w-0 flex-1 cursor-pointer items-center justify-between gap-3 text-left text-sm font-semibold ${FOCUS}`}><span className="truncate">{item.name}</span><span className="shrink-0 font-normal text-white/60"><T text={SIDE_LABEL[item.side]} /></span></button>
                                <button type="button" onClick={() => remove(item)} aria-label={`${t("Xóa thiết kế")}: ${item.name}`} title={t("Xóa thiết kế")} className={`grid size-11 shrink-0 cursor-pointer place-items-center text-white/60 hover:text-white ${FOCUS}`}><Trash2 size={17} strokeWidth={1.5} aria-hidden="true" /></button>
                            </div>
                        ))}
                        {size && (
                            <p className="mt-1 text-sm text-white/65"><T text="Khổ in khoảng" /> {cm(size.widthCm)} × {cm(size.heightCm)} cm
                                {/* INNOIR keeps large masters of its own prints; only a customer's file can be too small. */}
                                {size.dpi < upload.minDpi && !current!.image.src.startsWith(location.origin) && <span className="block text-amber-300"><T text="Ảnh hơi nhỏ so với khổ in, có thể bị mờ." /></span>}
                            </p>
                        )}
                        {current && <div className="mt-2 flex flex-wrap gap-2">
                            {placements.filter(item => item.side === current.side && item.enabled).map(item => (
                                <button key={item.id} type="button" className={SECONDARY} onClick={() => edit(prev => prev.map(layer => layer.id === current.id ? { ...layer, placementId: item.id, transform: fitted(layer, item.id, item.initial) } : layer))}><T text={item.label} /></button>
                            ))}
                        </div>}
                    </div>
                )}
                <div data-lenis-prevent className="mt-4 grid grid-cols-4 content-start gap-1.5 overflow-y-auto overscroll-contain max-lg:max-h-72 sm:max-lg:grid-cols-6 lg:min-h-0 lg:flex-1">
                    {details.map(print => (
                        <button key={print.url} type="button" disabled={busy} title={print.name} onClick={() => add([{ ...print, side }])}
                            style={{ background: print.look.poster }} className="aspect-square cursor-pointer p-2 transition-opacity hover:opacity-80 focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-blue-500">
                            {/* eslint-disable-next-line @next/next/no-img-element -- small local thumbnail */}
                            <img src={thumb(print.url)} alt={print.name} loading="lazy" className="size-full object-contain" />
                        </button>
                    ))}
                </div>
            </>
        ),
        tee: (
            <>
                <fieldset>
                    <legend className="text-sm text-white/60"><T text="Loại áo" /></legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {garments.map(item => (
                            <label key={item.id} className={OPTION}>
                                <input type="radio" name="garment" className={RADIO} checked={garmentId === item.id}
                                    onChange={() => { setGarmentId(item.id); if (!item.colors.some(c => c.id === colorId)) setColorId(item.colors[0].id); }} />
                                <T text={item.label} />
                            </label>
                        ))}
                    </div>
                </fieldset>
                {garment.description && <p className="mt-3 text-sm leading-6 text-white/60"><T text={garment.description} /></p>}
                <fieldset className="mt-7">
                    <legend className="text-sm text-white/60"><T text="Màu áo" /></legend>
                    <div className="mt-3 flex flex-wrap gap-2">
                        {garment.colors.map(item => (
                            <label key={item.id} className={OPTION}>
                                <input type="radio" name="color" className={RADIO} checked={color.id === item.id} onChange={() => { choseColor.current = true; setColorId(item.id); }} />
                                <span aria-hidden="true" className="size-4 rounded-full border border-white/40" style={{ background: item.hex }} />
                                <T text={item.label} />
                            </label>
                        ))}
                    </div>
                </fieldset>
            </>
        ),
        size: (
            <>
                <div className="divide-y divide-white/10 border-b border-white/10">
                    {garment.sizes.map(size => {
                        const value = quantities[size] ?? 0;
                        return (
                            <div key={size} className="flex items-center justify-between py-1.5">
                                <label htmlFor={`qty-${size}`} className="w-16 text-base font-semibold">{size}</label>
                                <div className="flex items-center">
                                    <button type="button" aria-label={`${t("Bớt")} ${size}`} disabled={value <= 0} className={`${BUTTON} w-11 px-0 text-lg hover:bg-white/10`} onClick={() => setQuantity(size, value - 1)}>−</button>
                                    <input id={`qty-${size}`} type="number" inputMode="numeric" min={0} max={MAX_PER_SIZE} step={1} value={value}
                                        onChange={event => setQuantity(size, event.target.valueAsNumber)}
                                        className={`h-11 w-12 bg-transparent text-center text-base tabular-nums [appearance:textfield] ${FOCUS} [&::-webkit-inner-spin-button]:appearance-none`} />
                                    <button type="button" aria-label={`${t("Thêm")} ${size}`} disabled={value >= MAX_PER_SIZE} className={`${BUTTON} w-11 px-0 text-lg hover:bg-white/10`} onClick={() => setQuantity(size, value + 1)}>+</button>
                                </div>
                            </div>
                        );
                    })}
                </div>
                <div className="mt-5 space-y-1 text-sm leading-6 text-white/65">
                    <p><T text={policy.leadTime} /></p>
                    <p><T text={policy.rush} /></p>
                    <p><T text="Giá cuối cùng do shop xác nhận sau khi xem thiết kế." /></p>
                </div>
            </>
        ),
    };

    const tool = (Icon: typeof Undo2, label: string, keys: string, run: (() => void) | false | undefined) => (
        <button type="button" disabled={!run} onClick={run || undefined} aria-label={t(label)} title={keys ? `${t(label)} (${keys})` : t(label)}
            className={`grid size-10 cursor-pointer place-items-center rounded-full text-white/80 transition-colors max-sm:w-auto max-sm:min-w-0 max-sm:flex-1 hover:bg-white/15 hover:text-white disabled:pointer-events-none disabled:opacity-30 ${FOCUS}`}><Icon size={18} strokeWidth={1.75} aria-hidden="true" /></button>
    );

    return (
        <section ref={section} id="studio" aria-labelledby="studio-title" className="scroll-mt-[76px]">
            <div className="mx-auto grid max-w-[1680px] px-5 pt-10 md:px-10 lg:h-[calc(100svh-76px)] lg:max-h-[940px] lg:min-h-[620px] lg:grid-cols-[1.75fr_1fr] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-x-[3vw]">
                <div className="relative flex min-h-0 min-w-0 flex-col items-center">
                    {/* The same light as behind the book, in the colour of the print. */}
                    <div aria-hidden="true" style={{ color: glow }}
                        className="pointer-events-none absolute -inset-x-[8%] -inset-y-[4%] bg-[radial-gradient(closest-side,currentColor_20%,transparent)] opacity-55 transition-[color] duration-1000 motion-reduce:transition-none" />
                    <div className="pointer-events-none relative z-10 flex mix-blend-difference *:pointer-events-auto sm:gap-2 [&>:nth-child(3)]:ml-10" role="group" aria-label={t("Mặt áo")}>
                        {SIDES.map(key => (
                            <button key={key} type="button" aria-pressed={side === key} onClick={() => show(key)}
                                className={`${BUTTON} max-sm:px-2 ${side === key ? "text-white underline decoration-2 underline-offset-8" : "text-white/60 hover:text-white"}`}><T text={SIDE_LABEL[key]} /></button>
                        ))}
                    </div>
                    {/* The stage lies behind the buttons, so that the pole runs through from top to bottom. */}
                    <TeeStage ref={stage} {...shirt} side={side} onSide={setSide} active={current} onSelect={setSelected} onChange={change} onCopy={copy} label={t(SIDE_LABEL[side])} />
                    <div className="w-full flex-1 max-lg:aspect-square max-lg:flex-none" />
                    <div className="absolute right-0 bottom-0 flex flex-col mix-blend-difference max-lg:bottom-20">
                        <button type="button" aria-label={t("Phóng to")} title={t("Phóng to")} onClick={() => stage.current?.zoom(0.75)} className={`${BUTTON} w-11 px-0 text-white/70 hover:text-white`}><Plus size={18} aria-hidden="true" /></button>
                        <button type="button" aria-label={t("Thu nhỏ")} title={t("Thu nhỏ")} onClick={() => stage.current?.zoom(1 / 0.75)} className={`${BUTTON} w-11 px-0 text-white/70 hover:text-white`}><Minus size={18} aria-hidden="true" /></button>
                    </div>
                    <div role="toolbar" aria-label={t("Chỉnh sửa hình")} className="relative z-10 flex h-11 items-center rounded-full bg-[#1c1c1c] px-1 max-sm:w-full lg:absolute lg:bottom-0">
                        {tool(Undo2, "Hoàn tác", "Ctrl Z", history.past.length > 0 && (() => dispatch({ type: "undo" })))}
                        {tool(Redo2, "Làm lại", "Ctrl Shift Z", history.future.length > 0 && (() => dispatch({ type: "redo" })))}
                        <span aria-hidden="true" className="mx-1 h-5 w-px bg-white/20" />
                        {tool(Copy, "Nhân đôi", "Ctrl D", current && (() => copy(current, 1.5)))}
                        {tool(AlignHorizontalJustifyCenter, "Căn giữa", "", current && (() => change(current.id, { ...current.transform, x: 0.5 })))}
                        {tool(RotateCw, "Xoay 90°", "", current && (() => turn(current)))}
                        {tool(FlipHorizontal2, "Lật ngang", "Shift H", current && (() => flip(current, "flipX")))}
                        {tool(FlipVertical2, "Lật dọc", "Shift V", current && (() => flip(current, "flipY")))}
                        {tool(BringToFront, "Đưa lên trên", "Ctrl ]", current && (() => restack(current, 1)))}
                        {tool(SendToBack, "Đưa xuống dưới", "Ctrl [", current && (() => restack(current, -1)))}
                        {tool(Trash2, "Xóa thiết kế", "Delete", current && (() => remove(current)))}
                        <details className="relative max-sm:hidden pointer-coarse:hidden">
                            <summary aria-label={t("Phím tắt")} title={t("Phím tắt")} className={`grid size-10 cursor-pointer list-none place-items-center rounded-full text-white/80 hover:bg-white/15 hover:text-white ${FOCUS}`}><Keyboard size={18} strokeWidth={1.75} aria-hidden="true" /></summary>
                            <dl className="absolute right-0 bottom-12 grid w-max grid-cols-[auto_auto] gap-x-6 gap-y-1.5 rounded-lg bg-[#1c1c1c] p-4 text-sm text-white/75">
                                {SHORTCUTS.map(([keys, label]) => <div key={keys} className="contents"><dt className="font-semibold text-white">{t(keys)}</dt><dd>{t(label)}</dd></div>)}
                            </dl>
                        </details>
                    </div>
                    <p className="pointer-events-none relative py-2 text-center text-sm text-white/65 mix-blend-difference lg:absolute lg:bottom-11 lg:left-3 lg:max-w-44 lg:text-left lg:max-xl:hidden"><T text={layers.length ? "Kéo hình để đặt vị trí, kéo áo để xoay" : "Chọn một hình để đặt lên áo"} /></p>
                    {error && <p role="alert" className="relative mb-2 bg-black px-3 py-1 text-center text-red-300"><T text={error} /></p>}
                </div>

                <div className="flex min-h-0 min-w-0 flex-col max-lg:mt-6">
                    <h2 id="studio-title" className="font-sans! text-3xl font-extrabold! tracking-normal! uppercase lg:text-4xl"><T text="Thiết kế áo" /></h2>
                    <div role="tablist" aria-label={t("Thiết kế áo")} className="mt-4 flex border-b border-white/20"
                        onKeyDown={event => {
                            const by = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
                            if (!by) return;
                            const next = TABS[(TABS.findIndex(([id]) => id === tab) + by + TABS.length) % TABS.length][0];
                            setTab(next);
                            document.getElementById(`tab-${next}`)?.focus();
                        }}>
                        {TABS.map(([id, label]) => (
                            <button key={id} id={`tab-${id}`} type="button" role="tab" aria-selected={tab === id} aria-controls="studio-panel" tabIndex={tab === id ? 0 : -1} onClick={() => setTab(id)}
                                className={`-mb-px min-h-12 flex-1 cursor-pointer border-b-2 text-base font-semibold transition-colors ${FOCUS} ${tab === id ? "border-white text-white" : "border-transparent text-white/60 hover:text-white"}`}><T text={label} /></button>
                        ))}
                    </div>
                    <div id="studio-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="flex min-h-0 flex-1 flex-col py-5 lg:overflow-y-auto">{panels[tab]}</div>
                </div>

                <div className="sticky bottom-0 z-20 -mx-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-2 border-t border-white/20 bg-black px-5 py-3 md:-mx-10 md:px-10 lg:static lg:col-span-2 lg:mx-0 lg:px-0 lg:py-4">
                    <div className="min-w-0">
                        <p className="text-base font-bold">
                            {priced ? <><Price value={pricing.min * (quantity || 1)} /> – <Price value={pricing.max * (quantity || 1)} />{!quantity && <> / {t("áo")}</>}</> : <T text="Liên hệ báo giá" />}
                        </p>
                        <p className="truncate text-sm text-white/65">{[t(garment.label), t(color.label), ...ordered.map(size => `${size} × ${quantities[size]}`)].join(" · ")}</p>
                    </div>
                    <div className="flex items-center gap-3 max-sm:w-full">
                        <p className="hidden max-w-sm text-sm leading-5 text-white/65 xl:block"><T text="Gửi cả ảnh PNG và file in cho INNOIR." /></p>
                        <button type="button" disabled={!layers.length || busy} onClick={() => save("design")} className={`${SECONDARY} min-h-12 max-sm:flex-1`}><FileDown size={18} aria-hidden="true" /><T text="Lưu file in" /></button>
                        <button type="button" disabled={!layers.length || busy} onClick={() => save("picture")} className={`${PRIMARY} min-h-12 px-6 text-base font-bold max-sm:flex-1`}><Download size={18} aria-hidden="true" /><T text="Lưu ảnh PNG" /></button>
                    </div>
                </div>
            </div>
        </section>
    );
}
