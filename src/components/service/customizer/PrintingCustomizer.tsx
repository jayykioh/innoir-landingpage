"use client";

import dynamic from "next/dynamic";
import { useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from "react";
import { Download, Upload } from "lucide-react";
import { Price, T, useMarket } from "@/components/Market";
import { details, findPrint, garments, MAX_PER_SIZE, petDesigns, placements, policy, pricing, thumb, upload, type Ground, type Pick, type PriceRange, type Side } from "@/data/printing";
import { clampTransform, type Transform } from "@/lib/printing/geometry";
import GarmentPreview, { exportMockup, placementOf, type Layer } from "./GarmentPreview";

const Shirt3D = dynamic(() => import("./Shirt3D"), { ssr: false });
const SIDES: Side[] = ["front", "back"];
const SIDE_LABEL = { front: "Mặt trước", back: "Mặt sau" };
const prints = petDesigns.flatMap(design => [design, ...(design.variants ?? [])].flatMap(print =>
    SIDES.flatMap(face => print[face] ? [{ name: print.id + " · " + face, url: print[face], ground: print.ground }] : [])
)).concat(details);

const BUTTON = "inline-flex min-h-11 items-center justify-center px-4 text-sm font-semibold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40";
const PRIMARY = `${BUTTON} bg-white text-black hover:bg-zinc-300`;
const SECONDARY = `${BUTTON} border border-white/30 text-white hover:border-white hover:bg-white hover:text-black`;
const OPTION = "relative flex min-h-11 cursor-pointer items-center gap-2 border border-white/25 px-4 text-sm text-white transition-colors hover:border-white has-checked:border-white has-checked:bg-white has-checked:text-black has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white";
const RADIO = "absolute inset-0 cursor-pointer opacity-0";

function Step({ id, n, title, children }: { id: string; n: string; title: string; children: ReactNode }) {
    return (
        <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28 border-b border-white/15 py-8">
            <h2 id={`${id}-title`} className="flex items-baseline gap-3 font-sans! text-lg font-bold uppercase tracking-wide md:text-xl">
                <span className="font-mono text-sm text-white/45">{n}</span>
                <T text={title} />
            </h2>
            <div className="mt-5">{children}</div>
        </section>
    );
}

function Range({ range, times = 1 }: { range: PriceRange; times?: number }) {
    return <><Price value={range.min * times} /> – <Price value={range.max * times} /></>;
}

type Source = { name: string; url: string; ground?: Ground; side: Side };

export default function PrintingCustomizer({ addRef }: { addRef?: Ref<(pick: Pick) => void> }) {
    const { t } = useMarket();
    const [garmentId, setGarmentId] = useState(garments[0].id);
    const [colorId, setColorId] = useState("white");
    const choseColor = useRef(false);
    const [side, setSide] = useState<Side>("front");
    const [layers, setLayers] = useState<Layer[]>([]);
    const [selected, setSelected] = useState<number>();
    const [rotate, setRotate] = useState(true);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const nextId = useRef(0);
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
    const quantity = garment.sizes.reduce((sum, size) => sum + (quantities[size] ?? 0), 0);
    const range = layers.length && layers.every(item => !item.image.src.startsWith("blob:"))
        ? pricing.pet : pricing.custom.garmentIds.includes(garmentId) ? pricing.custom : null;
    const priceBlock = range
        ? quantity > 0 ? <Range range={range} times={quantity} /> : <><Range range={range} /> / {t("áo")}</>
        : <T text="Liên hệ báo giá" />;
    const setQuantity = (size: string, value: number) =>
        setQuantities(prev => ({ ...prev, [size]: Math.min(Math.max(Number.isFinite(value) ? Math.trunc(value) : 0, 0), MAX_PER_SIZE) }));

    async function add(sources: Source[]) {
        if (!sources.length) return;
        setError("");
        setBusy(true);
        try {
            const loaded = await Promise.all(sources.map(async source => {
                const image = new Image();
                image.src = source.url;
                await image.decode();
                if (image.naturalWidth * image.naturalHeight > upload.maxPixels) throw new RangeError();
                const placement = placements.find(item => item.side === source.side && item.enabled)!;
                const count = layers.filter(item => item.side === source.side).length;
                const initial = count ? { x: .5, y: .8, s: .4, r: 0 } : placement.initial;
                const transform = clampTransform(placement.area, image.naturalWidth / image.naturalHeight, initial);
                return { id: ++nextId.current, name: source.name, image, side: source.side, placementId: placement.id, transform };
            }));
            if (!choseColor.current && !layers.length && sources[0].ground) setColorId(sources[0].ground === "dark" ? "black" : "white");
            setLayers(prev => [...prev, ...loaded]);
            setSide(loaded[0].side);
            setSelected(loaded[0].id);
        } catch (err) {
            sources.forEach(({ url }) => { if (urls.current.delete(url)) URL.revokeObjectURL(url); });
            setError(err instanceof RangeError ? "Ảnh có độ phân giải quá lớn để xem trước." : "Không đọc được ảnh này. Thử xuất lại file.");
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

    function addPick(pick: Pick) {
        const print = findPrint(pick.id);
        if (!print) return;
        void add(SIDES.flatMap(face => print[face] && (face === pick.side || pick.side === "both")
            ? [{ side: face, url: print[face], name: print.id + " · " + face, ground: print.ground }] : []));
    }
    useImperativeHandle(addRef, () => addPick);
    const arrived = useRef(false);
    useEffect(() => {
        if (arrived.current) return;
        arrived.current = true;
        const query = new URLSearchParams(window.location.search);
        const id = query.get("pet");
        const chosen = query.get("side");
        if (id) addPick({ id, side: chosen === "back" || chosen === "both" ? chosen : "front" });
    });

    function change(next: Transform, placementId = current?.placementId) {
        if (!current || !placementId) return;
        const transform = clampTransform(placementOf(placementId).area, current.image.naturalWidth / current.image.naturalHeight, next);
        setLayers(prev => prev.map(item => item.id === current.id ? { ...item, transform, placementId } : item));
    }

    function remove() {
        if (!current) return;
        if (urls.current.delete(current.image.src)) URL.revokeObjectURL(current.image.src);
        setLayers(prev => prev.filter(item => item.id !== current.id));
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

    const saveControls = (<>
        <button disabled={!layers.length || busy} onClick={save} className={`${PRIMARY} mt-4 w-full gap-3`}><Download size={18} /><T text="Lưu ảnh PNG" /></button>
        <p className="mt-2 text-sm text-white/60"><T text="Lưu hai mặt áo trong một ảnh rồi gửi cho INNOIR. Nếu dùng ảnh riêng, gửi kèm file gốc." /></p>
    </>);

    return (
        <div className="mx-auto max-w-[1560px] gap-x-14 px-5 py-10 md:px-10 lg:grid lg:grid-cols-[1.1fr_1fr]">
            <div className="top-[68px] z-10 min-w-0 self-start bg-black py-2 [@media(min-height:600px)]:sticky lg:top-20">
                <div className="flex items-center justify-between gap-2 max-sm:[&_button]:px-2 max-sm:[&_button]:text-xs">
                    <div className="flex">
                        {SIDES.map(key => (
                            <button key={key} className={side === key ? PRIMARY : SECONDARY} aria-pressed={side === key}
                                onClick={() => setSide(key)}><T text={SIDE_LABEL[key]} /></button>
                        ))}
                    </div>
                    <button className={rotate ? PRIMARY : SECONDARY} aria-pressed={rotate} onClick={() => setRotate(!rotate)}>{rotate ? "2D" : "3D"} ↻</button>
                </div>
                <div className="mt-3 grid place-items-center bg-[#353535]">
                    <div className="aspect-[5/6] w-full max-w-[30svh] lg:max-w-[min(50vh,560px)]">
                        {rotate ? <Shirt3D {...shirt} side={side} onSide={setSide} onFail={() => { setRotate(false); setError("Máy này chưa hỗ trợ xem áo 3D."); }} />
                            : <GarmentPreview {...shirt} side={side} active={current} onSelect={setSelected} onChange={change} label={t(SIDE_LABEL[side])} />}
                    </div>
                </div>
                <p className="mt-2 text-xs text-white/70 lg:text-sm"><T text={rotate ? "Kéo ngang để xoay áo. Chọn 2D để kéo hình in." : "Kéo hình để di chuyển, kéo chấm tròn để xoay hoặc góc vuông để đổi cỡ."} /></p>
                {error && <p role="alert" className="mt-2 text-red-300"><T text={error} /></p>}
                <div className="hidden lg:block">{saveControls}</div>
            </div>
            <div className="min-w-0">
                <h2 className="mt-5 font-sans! text-4xl font-extrabold! tracking-normal! uppercase lg:mt-0"><T text="Thiết kế áo" /></h2>
                <Step id="step-1" n="01" title="Chọn áo">
                    <fieldset>
                        <legend className="text-sm uppercase tracking-wide text-white/60"><T text="Loại áo" /></legend>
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
                    <fieldset className="mt-6">
                        <legend className="text-sm uppercase tracking-wide text-white/60"><T text="Màu áo" /></legend>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {garment.colors.map(item => (
                                <label key={item.id} className={OPTION}>
                                    <input type="radio" name="color" className={RADIO} checked={color.id === item.id} onChange={() => { choseColor.current = true; setColorId(item.id); }} />
                                    <span aria-hidden="true" className="size-4 border border-white/40" style={{ background: item.hex }} />
                                    <T text={item.label} />
                                </label>
                            ))}
                        </div>
                    </fieldset>
                </Step>

                <Step id="step-2" n="02" title="Chọn hình in">
                    <label className={`${SECONDARY} w-full cursor-pointer gap-3 focus-within:outline`}
                        onDragOver={event => event.preventDefault()} onDrop={event => { event.preventDefault(); addFile(event.dataTransfer.files[0]); }}>
                        <Upload size={16} /><T text="Tải ảnh lên" />
                        <input type="file" disabled={busy} accept={upload.accept.join(",")} className="sr-only"
                            onChange={event => { addFile(event.target.files?.[0]); event.target.value = ""; }} />
                    </label>
                    <div data-lenis-prevent className="mt-4 grid max-h-72 grid-cols-4 gap-2 overflow-y-auto overscroll-contain pr-2 sm:grid-cols-5">
                        {prints.map(print => (
                            <button key={print.url} disabled={busy} title={print.name} onClick={() => add([{ ...print, side }])}
                                className={`aspect-square cursor-pointer p-2 hover:opacity-80 focus-visible:outline-2 -outline-offset-4 focus-visible:outline-blue-500 ${print.ground === "light" ? "bg-[#f2eee4]" : "bg-[#222]"}`}>
                                {/* eslint-disable-next-line @next/next/no-img-element -- small local thumbnail */}
                                <img src={thumb(print.url)} alt={print.name} loading="lazy" className="size-full object-contain" />
                            </button>
                        ))}
                    </div>
                </Step>
                <Step id="step-3" n="03" title="Tùy chỉnh hình in">
                    <p className="mb-2 text-sm text-white/70"><T text={SIDE_LABEL[side]} /></p>
                    {current ? <>
                        <div className="flex flex-wrap gap-2">
                            {visible.map((item, index) => (
                                <button key={item.id} aria-pressed={item === current} className={`${item === current ? PRIMARY : SECONDARY} max-w-full`}
                                    onClick={() => setSelected(item.id)}><span className="truncate">{index + 1} · {item.name}</span></button>
                            ))}
                        </div>
                        <fieldset className="mt-4">
                            <legend className="text-sm uppercase tracking-wide text-white/60"><T text="Vị trí in" /></legend>
                            <div className="mt-3 flex flex-wrap gap-2">
                                {placements.filter(item => item.side === side && item.enabled).map(item => (
                                    <label key={item.id} className={OPTION}>
                                        <input type="radio" name={`placement-${side}`} className={RADIO} checked={current.placementId === item.id} onChange={() => change(item.initial, item.id)} />
                                        <T text={item.label} />
                                    </label>
                                ))}
                            </div>
                        </fieldset>

                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                            {([
                                ["x", "Ngang", 0, 100, current.transform.x * 100, (v: number) => ({ x: v / 100 })],
                                ["y", "Dọc", 0, 100, current.transform.y * 100, (v: number) => ({ y: v / 100 })],
                                ["s", "Kích thước", 5, 100, current.transform.s * 100, (v: number) => ({ s: v / 100 })],
                                ["r", "Xoay", -180, 180, current.transform.r, (v: number) => ({ r: v })],
                            ] as const).map(([key, label, min, max, value, patch]) => (
                                <label key={key} className="text-sm text-white/70">
                                    <span className="flex justify-between"><T text={label} /><output className="font-mono text-white">{Math.round(value)}{key === "r" ? "°" : "%"}</output></span>
                                    <input type="range" min={min} max={max} step={1} value={value} className="mt-2 w-full accent-white"
                                        onChange={event => change({ ...current.transform, ...patch(Number(event.target.value)) })} />
                                </label>
                            ))}
                        </div>
                        <div className="mt-5 flex flex-wrap gap-2">
                            <button type="button" className={SECONDARY} onClick={() => change({ ...current.transform, x: 0.5 })}><T text="Căn giữa ngang" /></button>
                            <button type="button" className={SECONDARY} onClick={() => change({ ...current.transform, y: 0.5 })}><T text="Căn giữa dọc" /></button>
                            <button type="button" className={SECONDARY} onClick={() => change(placementOf(current.placementId).initial)}><T text="Đặt lại" /></button>
                            <button type="button" className={SECONDARY} onClick={remove}><T text="Xóa thiết kế" /></button>
                        </div>
                    </> : <T text="Chưa có thiết kế cho mặt này." />}
                </Step>
                <Step id="step-4" n="04" title="Số lượng & kích thước">
                    <p className="text-sm text-white/60">{t(garment.label)} · {t(color.label)}</p>
                    <div className="mt-4 divide-y divide-white/10 border-y border-white/10">
                        {garment.sizes.map(size => {
                            const value = quantities[size] ?? 0;
                            return (
                                <div key={size} className="flex items-center justify-between py-2">
                                    <label htmlFor={`qty-${size}`} className="w-16 font-mono text-base">{size}</label>
                                    <div className="flex items-center">
                                        <button type="button" aria-label={`${t("Bớt")} ${size}`} disabled={value <= 0} className={`${SECONDARY} w-11 px-0`} onClick={() => setQuantity(size, value - 1)}>−</button>
                                        <input id={`qty-${size}`} type="number" inputMode="numeric" min={0} max={MAX_PER_SIZE} step={1} value={value}
                                            onChange={event => setQuantity(size, event.target.valueAsNumber)}
                                            className="h-11 w-16 border-y border-white/30 bg-transparent text-center font-mono [appearance:textfield] focus-visible:outline-2 focus-visible:outline-white [&::-webkit-inner-spin-button]:appearance-none" />
                                        <button type="button" aria-label={`${t("Thêm")} ${size}`} disabled={value >= MAX_PER_SIZE} className={`${SECONDARY} w-11 px-0`} onClick={() => setQuantity(size, value + 1)}>+</button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    <dl className="mt-5 grid grid-cols-2 gap-y-2 text-base">
                        <dt className="text-white/60"><T text="Tổng số lượng" /></dt><dd className="text-right font-mono">{quantity}</dd>
                        {range && <><dt className="text-white/60"><T text="Đơn giá" /></dt><dd className="text-right"><Range range={range} /></dd></>}
                        <dt className="text-white/60"><T text="Giá tham khảo" /></dt><dd className="text-right font-semibold">{priceBlock}</dd>
                    </dl>
                    <div className="mt-4 border border-white/15 p-4 text-sm leading-6 text-white/70">
                        <p className="font-semibold uppercase tracking-wide text-white"><T text="Chính sách in" /></p>
                        <p className="mt-1"><T text={policy.leadTime} /></p>
                        <p><T text={policy.rush} /></p>
                        <p><T text="Giá cuối cùng do shop xác nhận sau khi xem thiết kế." /></p>
                    </div>
                </Step>

                <div className="lg:hidden">{saveControls}</div>
            </div>
        </div>
    );
}
