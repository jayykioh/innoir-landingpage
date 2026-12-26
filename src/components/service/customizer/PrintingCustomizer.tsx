"use client";

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Download, Trash2, Upload } from "lucide-react";
import { Price, T, useMarket } from "@/components/Market";
import { details, findPrint, garments, MAX_PER_SIZE, placements, policy, pricing, thumb, upload, type Ground, type Pick, type Side } from "@/data/printing";
import { clampTransform, type Transform } from "@/lib/printing/geometry";
import { exportMockup, placementOf, type Layer } from "./tee";
import TeeStage from "./TeeStage";

const SIDES: Side[] = ["front", "back"];
const SIDE_LABEL = { front: "Mặt trước", back: "Mặt sau" };
const TABS = [["print", "Hình in"], ["tee", "Áo"], ["size", "Size"]] as const;
type Tab = (typeof TABS)[number][0];

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white";
const BUTTON = `inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 px-4 text-sm font-semibold transition-colors ${FOCUS} disabled:cursor-not-allowed disabled:opacity-40`;
const PRIMARY = `${BUTTON} bg-white text-black hover:bg-zinc-300`;
const SECONDARY = `${BUTTON} border border-white/25 text-white hover:border-white`;
const OPTION = "relative flex min-h-11 cursor-pointer items-center gap-2 border border-white/25 px-4 text-sm text-white transition-colors hover:border-white has-checked:border-white has-checked:bg-white has-checked:text-black has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white";
const RADIO = "absolute inset-0 cursor-pointer opacity-0";

type Source = { name: string; url: string; ground?: Ground; side: Side };

/** The bench under the book: the tee on the left, one group of choices at a time on the right, the order along the bottom. */
export default function PrintingCustomizer({ addRef }: { addRef?: Ref<(pick: Pick) => void> }) {
    const { t } = useMarket();
    const [tab, setTab] = useState<Tab>("print");
    const [garmentId, setGarmentId] = useState("oversized");
    const [colorId, setColorId] = useState("white");
    const choseColor = useRef(false);
    const [side, setSide] = useState<Side>("front");
    const [layers, setLayers] = useState<Layer[]>([]);
    const [selected, setSelected] = useState<number>();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [quantities, setQuantities] = useState<Record<string, number>>({});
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
    const visible = layers.filter(item => item.side === side);
    const current = visible.find(item => item.id === selected) ?? visible.at(-1);
    const ordered = garment.sizes.filter(size => quantities[size]);
    const quantity = ordered.reduce((sum, size) => sum + quantities[size], 0);
    const priced = pricing.garmentIds.includes(garmentId);
    const glow = details.find(item => item.name === (current ?? layers.at(-1))?.name)?.look.page ?? "#6d6a62";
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
                const placement = placements.find(item => item.side === source.side && item.enabled)!;
                const count = kept.filter(item => item.side === source.side).length;
                const initial = count ? { x: .5, y: .75, s: .45, r: 0 } : placement.initial;
                const transform = clampTransform(placement.area, image.naturalWidth / image.naturalHeight, initial);
                return { id: ++nextId.current, name: source.name, image, side: source.side, placementId: placement.id, transform };
            }));
            if (!choseColor.current && !kept.length && sources[0].ground) setColorId(sources[0].ground === "dark" ? "black" : "white");
            setLayers(prev => [...prev.filter(item => !replaced.includes(item.id)), ...loaded]);
            setSide(loaded[0].side);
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
        if (!(upload.accept as readonly string[]).includes(file.type)) return setError("Chỉ nhận file PNG, JPG hoặc WEBP.");
        if (file.size > upload.maxBytes) return setError(`File quá lớn. Tối đa ${upload.maxBytes / 1024 / 1024} MB.`);
        const url = URL.createObjectURL(file);
        urls.current.add(url);
        void add([{ name: file.name, url, side }]);
    }

    /** A print chosen in the book takes the place of the one chosen there before. */
    async function addPick(pick: Pick) {
        const print = findPrint(pick.id);
        if (!print) return;
        setTab("print");
        fromBook.current = await add(SIDES.flatMap(face => print[face] && (face === pick.side || pick.side === "both")
            ? [{ side: face, url: print[face], name: print.name, ground: print.ground }] : []), fromBook.current);
    }
    useImperativeHandle(addRef, () => addPick);

    function change(next: Transform, placementId = current?.placementId) {
        if (!current || !placementId) return;
        const transform = clampTransform(placementOf(placementId).area, current.image.naturalWidth / current.image.naturalHeight, next);
        setLayers(prev => prev.map(item => item.id === current.id ? { ...item, transform, placementId } : item));
    }

    function remove(layer: Layer) {
        // A picture of the customer's own is freed once nothing shows it.
        if (urls.current.delete(layer.image.src)) URL.revokeObjectURL(layer.image.src);
        setLayers(prev => prev.filter(item => item.id !== layer.id));
    }

    async function save() {
        setError("");
        setBusy(true);
        const sizes = garment.sizes.filter(size => quantities[size]).map(size => size + " × " + quantities[size]);
        try {
            await exportMockup(shirt, { front: t(SIDE_LABEL.front), back: t(SIDE_LABEL.back) },
                [t(garment.label), t(color.label), ...sizes].join("   ·   "));
        } catch {
            setError("Không lưu được ảnh PNG. Vui lòng thử lại.");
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
                    <input type="file" disabled={busy} accept={upload.accept.join(",")} className="sr-only"
                        onChange={event => { addFile(event.target.files?.[0]); event.target.value = ""; }} />
                </label>
                {visible.length > 0 && (
                    <div className="mt-4">
                        {visible.map(item => (
                            <div key={item.id} className={`flex items-center border-l-2 pl-3 ${item === current ? "border-white" : "border-transparent text-white/60"}`}>
                                <button type="button" aria-pressed={item === current} onClick={() => setSelected(item.id)} className={`min-h-11 min-w-0 flex-1 cursor-pointer truncate text-left text-sm font-semibold ${FOCUS}`}>{item.name}</button>
                                <button type="button" onClick={() => remove(item)} aria-label={`${t("Xóa thiết kế")}: ${item.name}`} title={t("Xóa thiết kế")} className={`grid size-11 shrink-0 cursor-pointer place-items-center text-white/60 hover:text-white ${FOCUS}`}><Trash2 size={17} strokeWidth={1.5} aria-hidden="true" /></button>
                            </div>
                        ))}
                        <div className="mt-2 flex flex-wrap gap-2">
                            {placements.filter(item => item.side === side && item.enabled).map(item => (
                                <button key={item.id} type="button" className={SECONDARY} onClick={() => change(item.initial, item.id)}><T text={item.label} /></button>
                            ))}
                        </div>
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

    return (
        <section id="studio" aria-labelledby="studio-title" className="scroll-mt-[76px]">
            <div className="mx-auto grid max-w-[1680px] px-5 pt-10 md:px-10 lg:h-[calc(100svh-76px)] lg:max-h-[940px] lg:min-h-[620px] lg:grid-cols-[1.75fr_1fr] lg:grid-rows-[minmax(0,1fr)_auto] lg:gap-x-[3vw]">
                <div className="relative flex min-h-0 min-w-0 flex-col items-center">
                    {/* The same light as behind the book, in the colour of the print. */}
                    <div aria-hidden="true" style={{ color: glow }}
                        className="pointer-events-none absolute -inset-x-[8%] -inset-y-[4%] bg-[radial-gradient(closest-side,currentColor_20%,transparent)] opacity-55 transition-[color] duration-1000 motion-reduce:transition-none" />
                    <div className="relative z-10 flex gap-1" role="group" aria-label={t("Mặt áo")}>
                        {SIDES.map(key => (
                            <button key={key} type="button" aria-pressed={side === key} onClick={() => setSide(key)}
                                className={`${BUTTON} ${side === key ? "text-white underline decoration-2 underline-offset-8" : "text-white/60 hover:text-white"}`}><T text={SIDE_LABEL[key]} /></button>
                        ))}
                    </div>
                    <div className="relative grid min-h-0 w-full flex-1 place-items-center [container-type:size] max-lg:aspect-[1000/780] max-lg:flex-none">
                        <div className="w-[min(100cqw,calc(100cqh*1000/780))]">
                            <TeeStage {...shirt} side={side} onSide={setSide} active={current} onSelect={setSelected} onChange={change} label={t(SIDE_LABEL[side])} />
                        </div>
                    </div>
                    <p className="relative py-2 text-center text-sm text-white/65"><T text={current ? "Kéo hình để đặt vị trí, kéo áo để xoay" : "Chọn một hình để đặt lên áo"} /></p>
                    {error && <p role="alert" className="relative pb-2 text-center text-red-300"><T text={error} /></p>}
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
                    <div className="flex items-center gap-5 max-sm:w-full">
                        <p className="hidden max-w-sm text-sm leading-5 text-white/65 xl:block"><T text="Lưu hai mặt áo trong một ảnh rồi gửi cho INNOIR. Nếu dùng ảnh riêng, gửi kèm file gốc." /></p>
                        <button type="button" disabled={!layers.length || busy} onClick={save} className={`${PRIMARY} min-h-12 px-6 text-base font-bold max-sm:w-full`}><Download size={18} aria-hidden="true" /><T text="Lưu ảnh PNG" /></button>
                    </div>
                </div>
            </div>
        </section>
    );
}
