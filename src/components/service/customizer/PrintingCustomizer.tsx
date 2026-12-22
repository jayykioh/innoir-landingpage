"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Price, T, useMarket } from "@/components/Market";
import { findPrint, garments, MAX_PER_SIZE, petDesigns, placements, policy, pricing, thumb, upload, type Pick, type PriceRange, type Side } from "@/data/printing";
import { clampTransform, printDimensions, type Transform } from "@/lib/printing/geometry";
import { validateContact, type Contact, type Errors } from "@/lib/printing/validation";
import { siteConfig } from "@/lib/site";
import InquiryForm from "./InquiryForm";
import GarmentPreview, { download, exportMockup, layout, placementOf, type Artwork, type SideState } from "./GarmentPreview";

const Catalogue = dynamic(() => import("@/components/service/catalogue/Catalogue"), { ssr: false });

const SIDES: Side[] = ["front", "back"];
const SIDE_LABEL: Record<Side, string> = { front: "Mặt trước", back: "Mặt sau" };
const DISCLAIMER = "Hình ảnh mô phỏng chỉ mang tính tham khảo. Màu sắc, kích thước và vị trí in thực tế sẽ được INNOIR xác nhận trước khi sản xuất.";
const PREVIEW_NOTE = "INNOIR · ẢNH MÔ PHỎNG · KHÔNG DÙNG ĐỂ IN";

const BUTTON = "inline-flex min-h-11 items-center justify-center px-4 text-sm font-semibold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white disabled:cursor-not-allowed disabled:opacity-40";
const PRIMARY = `${BUTTON} bg-white text-black hover:bg-zinc-300`;
const SECONDARY = `${BUTTON} border border-white/30 text-white hover:border-white hover:bg-white hover:text-black`;
const OPTION = "relative flex min-h-11 cursor-pointer items-center gap-2 border border-white/25 px-4 text-sm text-white transition-colors hover:border-white has-checked:border-white has-checked:bg-white has-checked:text-black has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white";
const RADIO = "absolute inset-0 cursor-pointer opacity-0";

const blankSide = (side: Side): SideState => {
    const placement = placements.find(item => item.side === side && item.enabled)!;
    return { artwork: null, placementId: placement.id, transform: placement.initial };
};
const blankContact: Contact = { name: "", phone: "", dueDate: "", notes: "", rush: false, consent: false };
const formatSize = (cm: number) => cm.toLocaleString("vi-VN", { maximumFractionDigits: 1 });
const vnd = (value: number) => `${value.toLocaleString("vi-VN")} VND`;
const release = (artwork: Artwork | null) => artwork?.file && URL.revokeObjectURL(artwork.url);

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

export default function PrintingCustomizer() {
    const { t } = useMarket();
    const [garmentId, setGarmentId] = useState(garments[0].id);
    const [colorId, setColorId] = useState(garments[0].colors[0].id);
    const [side, setSide] = useState<Side>("front");
    const [sides, setSides] = useState<Record<Side, SideState>>(() => ({ front: blankSide("front"), back: blankSide("back") }));
    const [uploadErrors, setUploadErrors] = useState<Partial<Record<Side, string>>>({});
    const [showArea, setShowArea] = useState(true);
    const [quantities, setQuantities] = useState<Record<string, number>>({});
    const [contact, setContact] = useState<Contact>(blankContact);
    const [errors, setErrors] = useState<Errors>({});
    const [copied, setCopied] = useState<boolean | null>(null);
    const [browsing, setBrowsing] = useState(false);
    /** A catalogue pick waiting for the customer to agree to replace their own upload. */
    const [pending, setPending] = useState<Partial<Record<Side, Artwork>> | null>(null);
    const sidesRef = useRef(sides);

    // Object URLs live as long as the upload; release whatever is left when the page closes.
    useEffect(() => { sidesRef.current = sides; }, [sides]);
    useEffect(() => () => SIDES.forEach(key => release(sidesRef.current[key].artwork)), []);

    const garment = garments.find(item => item.id === garmentId)!;
    const color = garment.colors.find(item => item.id === colorId) ?? garment.colors[0];
    const current = sides[side];
    const printed = SIDES.filter(key => sides[key].artwork);
    const quantity = garment.sizes.reduce((sum, size) => sum + (quantities[size] ?? 0), 0);

    // An own upload is priced as custom printing; only ready-made pet designs use the pet price.
    const onlyPets = printed.length > 0 && printed.every(key => !sides[key].artwork!.file);
    const range = onlyPets ? pricing.pet : pricing.custom.garmentIds.includes(garmentId) ? pricing.custom : null;

    const updateSide = (key: Side, patch: Partial<SideState>) => setSides(prev => ({ ...prev, [key]: { ...prev[key], ...patch } }));
    const setTransform = (key: Side, transform: Transform) => {
        const box = layout(sides[key]);
        updateSide(key, { transform: clampTransform(box.area, box.aspect, transform) });
    };
    const removeArtwork = (key: Side) => {
        release(sides[key].artwork);
        updateSide(key, { artwork: null, transform: placementOf(sides[key].placementId).initial });
    };
    const placeArtwork = (key: Side, artwork: Artwork) => {
        release(sidesRef.current[key].artwork);
        const placement = placementOf(sidesRef.current[key].placementId);
        updateSide(key, { artwork, transform: clampTransform(placement.area, artwork.width / artwork.height, placement.initial) });
        setUploadErrors(prev => ({ ...prev, [key]: "" }));
        setSide(key);
    };

    const addFile = async (key: Side, file: File | undefined) => {
        if (!file) return;
        const fail = (message: string) => setUploadErrors(prev => ({ ...prev, [key]: message }));
        if (!(upload.accept as readonly string[]).includes(file.type)) return fail("Chỉ nhận file PNG, JPG hoặc WEBP.");
        if (file.size > upload.maxBytes) return fail(`File quá lớn. Tối đa ${upload.maxBytes / 1024 / 1024} MB.`);
        try {
            // createImageBitmap decodes off the main thread.
            const bitmap = await createImageBitmap(file);
            const { width, height } = bitmap;
            bitmap.close();
            if (width * height > upload.maxPixels) return fail("Ảnh có độ phân giải quá lớn để xem trước.");
            placeArtwork(key, { file, name: file.name, url: URL.createObjectURL(file), width, height });
        } catch {
            fail("Không đọc được ảnh này. Thử xuất lại file.");
        }
    };

    const placeAll = (picked: Partial<Record<Side, Artwork>>) => {
        const chosen = SIDES.filter(key => picked[key]);
        chosen.forEach(key => placeArtwork(key, picked[key]!));
        setSide(chosen[0]);
        setPending(null);
    };

    /** Loads catalogue artwork onto the given sides; an own upload is only replaced after a yes. */
    const addPrint = async (id: string, sources: Partial<Record<Side, Side>>) => {
        const print = findPrint(id);
        const wanted = SIDES.filter(key => sources[key] && print?.[sources[key]]);
        if (!print || !wanted.length) return;
        try {
            const loaded = await Promise.all(wanted.map(async key => {
                const from = sources[key]!;
                const image = new Image();
                image.src = print[from]!;
                await image.decode();
                return [key, { name: `${t("Mẫu pet")}: ${print.id} ${print.name} (${t(SIDE_LABEL[from]).toLowerCase()})`, url: print[from]!, width: image.naturalWidth, height: image.naturalHeight, ground: print.ground }] as const;
            }));
            const picked: Partial<Record<Side, Artwork>> = Object.fromEntries(loaded);
            // On an empty design, start from a tee the artwork can be seen on.
            if (SIDES.every(key => !sidesRef.current[key].artwork)) setColorId(print.ground === "light" ? "white" : "black");
            if (wanted.some(key => sidesRef.current[key].artwork?.file)) setPending(picked);
            else placeAll(picked);
        } catch {
            setUploadErrors(prev => ({ ...prev, [wanted[0]]: "Không tải được mẫu này." }));
        }
    };
    const addPick = ({ id, side: chosen }: Pick) => addPrint(id, chosen === "both" ? { front: "front", back: "back" } : { [chosen]: chosen });

    // Arriving from the catalogue: /service/customize?pet=PET-001&side=both
    const arrive = useRef(addPick);
    useEffect(() => { arrive.current = addPick; });
    useEffect(() => {
        const query = new URLSearchParams(window.location.search);
        const id = query.get("pet");
        const chosen = query.get("side");
        if (id) arrive.current({ id, side: chosen === "back" || chosen === "both" ? chosen : "front" });
    }, []);

    const choosePlacement = (key: Side, id: string) => {
        const placement = placementOf(id);
        const art = sides[key].artwork;
        updateSide(key, { placementId: id, transform: clampTransform(placement.area, art ? art.width / art.height : 1, placement.initial) });
    };

    const setQuantity = (size: string, value: number) =>
        setQuantities(prev => ({ ...prev, [size]: Math.min(Math.max(Number.isFinite(value) ? Math.trunc(value) : 0, 0), MAX_PER_SIZE) }));

    const sizeList = garment.sizes.filter(size => quantities[size]).map(size => `${size} × ${quantities[size]}`).join(", ") || "—";

    const message = () => {
        const lines = [
            t("Chào INNOIR, mình muốn in áo theo yêu cầu:"),
            `- ${t("Loại áo")}: ${t(garment.label)}, ${t("màu")} ${t(color.label)}`,
            `- ${t("Số lượng")}: ${sizeList} (${t("tổng")} ${quantity})`,
        ];
        for (const key of printed) {
            const state = sides[key];
            const art = state.artwork!;
            const placement = placementOf(state.placementId);
            const dims = printDimensions(placement.area, art.width / art.height, state.transform, art.width);
            lines.push(`- ${t(SIDE_LABEL[key])}: ${art.name}, ${t(placement.label)}${dims ? `, ~${formatSize(dims.widthCm)} × ${formatSize(dims.heightCm)} cm` : ""}`);
        }
        lines.push(`- ${t("Giá tham khảo")}: ${range ? `${vnd(range.min)} – ${vnd(range.max)} / ${t("áo")}` : t("Liên hệ báo giá")}`);
        if (contact.rush) lines.push(`- ${t("Cần lấy gấp (có phụ thu)")}`);
        if (contact.dueDate) lines.push(`- ${t("Ngày muốn nhận áo")}: ${contact.dueDate}`);
        lines.push(`- ${t("Tên")}: ${contact.name.trim()}${contact.phone.trim() ? `, ${contact.phone.trim()}` : ""}`);
        if (contact.notes.trim()) lines.push(`- ${t("Ghi chú")}: ${contact.notes.trim()}`);
        if (printed.some(key => sides[key].artwork!.file)) lines.push(t("Mình gửi kèm ảnh mô phỏng và file thiết kế gốc."));
        return lines.join("\n");
    };

    const downloadMockups = async () => {
        for (const key of printed.length ? printed : [side]) {
            const blob = await exportMockup(garment, color, key, sides[key], PREVIEW_NOTE);
            download(blob, `innoir-mockup-${garment.id}-${color.id}-${key}.png`);
        }
    };

    /** Validates, then opens the chat. Instagram cannot be pre-filled, so the message is copied first. */
    const send = (channel: "instagram" | "whatsapp") => {
        const found = validateContact(contact, new Date().toLocaleDateString("en-CA"));
        if (!printed.length) found.sides = "Chọn hoặc tải lên ít nhất một thiết kế.";
        if (quantity < 1) found.quantities = "Chọn ít nhất 1 áo.";
        setErrors(found);
        const first = Object.keys(found)[0];
        if (first) {
            setCopied(null);
            document.getElementById(first === "sides" ? "step-2" : first === "quantities" ? `qty-${garment.sizes[0]}` : `field-${first}`)?.focus();
            if (first === "sides") document.getElementById("step-2")?.scrollIntoView();
            return;
        }
        const text = message();
        if (channel === "whatsapp") {
            window.open(`${siteConfig.social.whatsapp.url}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
            return;
        }
        setCopied(false);
        navigator.clipboard?.writeText(text).then(() => setCopied(true), () => {});
        window.open(siteConfig.social.instagram.url, "_blank", "noopener");
    };

    const dims = current.artwork && printDimensions(placementOf(current.placementId).area, current.artwork.width / current.artwork.height, current.transform, current.artwork.width);
    const priceBlock = range
        ? quantity > 0 ? <Range range={range} times={quantity} /> : <><Range range={range} /> / {t("áo")}</>
        : <T text="Liên hệ báo giá" />;

    return (
        <div className="mx-auto grid max-w-[1800px] gap-x-12 px-4 pt-28 pb-32 md:px-6 md:pt-36 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:pb-24">
            <div className="lg:sticky lg:top-24 lg:self-start">
                <p className="font-mono text-xs leading-6 uppercase tracking-[0.2em] text-white/65"><T text="Dịch vụ in theo yêu cầu" /></p>
                <h1 className="mt-6 font-sans! text-5xl font-extrabold! leading-[1.22] tracking-normal! uppercase md:text-7xl"><T text="Thiết kế áo" /></h1>

                <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                    <div role="radiogroup" aria-label={t("Mặt áo")} className="flex">
                        {SIDES.map(key => (
                            <label key={key} className={`${OPTION} -ml-px first:ml-0`}>
                                <input type="radio" name="side" className={RADIO} checked={side === key} onChange={() => setSide(key)} />
                                <T text={SIDE_LABEL[key]} />{sides[key].artwork && <span aria-hidden="true">•</span>}
                            </label>
                        ))}
                    </div>
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-white/70">
                        <input type="checkbox" className="size-4 accent-white" checked={showArea} onChange={event => setShowArea(event.target.checked)} />
                        <T text="Hiện vùng in" />
                    </label>
                </div>

                <div className="mx-auto mt-4 max-w-[52vh] bg-[#0d0d0d] lg:max-w-[70vh]">
                    <GarmentPreview
                        garment={garment} color={color} side={side} state={current} showArea={showArea}
                        onChange={transform => setTransform(side, transform)}
                        label={`${t(SIDE_LABEL[side])}: ${t("kéo để di chuyển, kéo ô vuông để đổi kích thước, kéo chấm tròn để xoay. Bàn phím: mũi tên, + −, [ ].")}`}
                    />
                </div>
                <p className="mt-3 text-sm leading-6 text-white/55"><T text={DISCLAIMER} /></p>
            </div>

            <div className="mt-6 border-t border-white/15 lg:mt-0">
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
                                    <input type="radio" name="color" className={RADIO} checked={color.id === item.id} onChange={() => setColorId(item.id)} />
                                    <span aria-hidden="true" className="size-4 border border-white/40" style={{ background: item.hex }} />
                                    <T text={item.label} />
                                </label>
                            ))}
                        </div>
                    </fieldset>
                </Step>

                <Step id="step-2" n="02" title="Chọn thiết kế">
                    <div className="grid gap-6 sm:grid-cols-2">
                        {SIDES.map(key => {
                            const art = sides[key].artwork;
                            const fileInput = (
                                <input type="file" accept={upload.accept.join(",")} className="sr-only"
                                    onChange={event => { addFile(key, event.target.files?.[0]); event.target.value = ""; }} />
                            );
                            return (
                                <div key={key}>
                                    <p className="text-sm uppercase tracking-wide text-white/60"><T text={SIDE_LABEL[key]} /></p>
                                    {art ? (
                                        <div className="mt-2 flex gap-3 border border-white/20 p-3">
                                            {/* eslint-disable-next-line @next/next/no-img-element -- local blob or catalogue preview */}
                                            <img src={art.url} alt="" className={`size-20 shrink-0 object-contain ${art.ground === "light" ? "bg-[#f2eee4]" : "bg-[repeating-conic-gradient(#222_0_25%,#333_0_50%)] bg-[length:16px_16px]"}`} />
                                            <div className="min-w-0 text-sm">
                                                <p className="truncate text-white">{art.name}</p>
                                                {art.file && <p className="text-white/55">{art.width} × {art.height} px</p>}
                                                <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                                                    <label className="cursor-pointer underline underline-offset-4 has-focus-visible:outline-2 has-focus-visible:outline-white">
                                                        <T text="Thay ảnh" />{fileInput}
                                                    </label>
                                                    <button type="button" className="underline underline-offset-4" onClick={() => removeArtwork(key)}><T text="Xóa" /></button>
                                                </div>
                                            </div>
                                        </div>
                                    ) : (
                                        <label
                                            className="mt-2 flex min-h-32 cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-white/30 p-4 text-center text-sm text-white/70 transition-colors hover:border-white has-focus-visible:outline-2 has-focus-visible:outline-offset-4 has-focus-visible:outline-white"
                                            onDragOver={(event: DragEvent) => event.preventDefault()}
                                            onDrop={(event: DragEvent) => { event.preventDefault(); addFile(key, event.dataTransfer.files[0]); }}
                                        >
                                            <span className="font-semibold text-white"><T text="Kéo thả hoặc chọn ảnh của bạn" /></span>
                                            <span>PNG, JPG, WEBP · {t("tối đa")} {upload.maxBytes / 1024 / 1024} MB</span>
                                            {fileInput}
                                        </label>
                                    )}
                                    {uploadErrors[key] && <p role="alert" className="mt-2 text-sm text-red-400"><T text={uploadErrors[key]!} /></p>}
                                </div>
                            );
                        })}
                    </div>
                    {errors.sides && !printed.length && <p className="mt-3 text-sm text-red-400"><T text={errors.sides} /></p>}
                    <p className="mt-3 text-sm leading-6 text-white/50"><T text="Ảnh chỉ nằm trên máy bạn, không được tải lên đâu cả. PNG nền trong suốt cho kết quả xem trước tốt nhất." /></p>

                    <h3 className="mt-8 text-sm uppercase tracking-wide text-white/60"><T text="Hoặc chọn mẫu pet có sẵn" /></h3>
                    <p className="mt-1 text-sm text-white/50">
                        {pricing.pet ? <><Range range={pricing.pet} /> / {t("áo")}</> : <T text="Giá mẫu pet: liên hệ báo giá." />}
                        {" "}{t("Mẫu sẽ được in lên")} {t(SIDE_LABEL[side]).toLowerCase()}.
                    </p>
                    <button type="button" className={`${SECONDARY} mt-3`} onClick={() => setBrowsing(true)}><T text="Mở catalogue" />&nbsp;↗</button>
                    {petDesigns.length ? (
                        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
                            {petDesigns.map(pet => {
                                // The back takes the design's own back print when there is one.
                                const from = side === "back" && pet.back ? "back" : "front";
                                return (
                                    <button key={pet.id} type="button" onClick={() => addPrint(pet.id, { [side]: from })}
                                        aria-pressed={current.artwork?.url === pet[from]}
                                        className="border border-white/20 p-2 text-xs text-white/80 transition-colors hover:border-white aria-pressed:border-white aria-pressed:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                                        {/* eslint-disable-next-line @next/next/no-img-element -- small catalogue thumbnail */}
                                        <img src={thumb(pet[from]!)} alt="" loading="lazy" className={`aspect-square w-full object-contain p-2 ${pet.ground === "light" ? "bg-[#f2eee4]" : "bg-[#191919]"}`} />
                                        <span className="mt-1 block truncate">{pet.name}</span>
                                    </button>
                                );
                            })}
                        </div>
                    ) : (
                        <p className="mt-3 border border-white/15 p-4 text-sm text-white/60"><T text="Mẫu pet đang được cập nhật. Bạn có thể nhắn shop để xem mẫu tại quán." /></p>
                    )}
                </Step>

                <Step id="step-3" n="03" title="Tùy chỉnh hình in">
                    <p className="text-sm text-white/60">{t("Đang chỉnh")}: <span className="text-white">{t(SIDE_LABEL[side])}</span></p>
                    <fieldset className="mt-4">
                        <legend className="text-sm uppercase tracking-wide text-white/60"><T text="Vị trí in" /></legend>
                        <div className="mt-3 flex flex-wrap gap-2">
                            {placements.filter(item => item.side === side && item.enabled).map(item => (
                                <label key={item.id} className={OPTION}>
                                    <input type="radio" name={`placement-${side}`} className={RADIO} checked={current.placementId === item.id} onChange={() => choosePlacement(side, item.id)} />
                                    <T text={item.label} />
                                </label>
                            ))}
                        </div>
                    </fieldset>

                    {current.artwork ? (
                        <>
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
                                            onChange={event => setTransform(side, { ...current.transform, ...patch(Number(event.target.value)) })} />
                                    </label>
                                ))}
                            </div>
                            <div className="mt-5 flex flex-wrap gap-2">
                                <button type="button" className={SECONDARY} onClick={() => setTransform(side, { ...current.transform, x: 0.5 })}><T text="Căn giữa ngang" /></button>
                                <button type="button" className={SECONDARY} onClick={() => setTransform(side, { ...current.transform, y: 0.5 })}><T text="Căn giữa dọc" /></button>
                                <button type="button" className={SECONDARY} onClick={() => setTransform(side, placementOf(current.placementId).initial)}><T text="Đặt lại" /></button>
                                <button type="button" className={SECONDARY} onClick={() => removeArtwork(side)}><T text="Xóa thiết kế" /></button>
                            </div>
                            <p className="mt-4 text-sm text-white/60">
                                {/* A catalogue design is a web preview here: its pixel size says nothing about the print. */}
                                {current.artwork.file && <>{t("Ảnh gốc")}: {current.artwork.width} × {current.artwork.height} px</>}
                                {dims && <> · {t("Kích thước in ước tính")}: {formatSize(dims.widthCm)} × {formatSize(dims.heightCm)} cm</>}
                            </p>
                            {current.artwork.file && dims && dims.dpi < upload.minDpi && (
                                <p role="status" className="mt-2 text-sm text-amber-300">
                                    {t("Ảnh có độ phân giải thấp cho kích thước này")} (~{Math.round(dims.dpi)} DPI). {t("Bản in có thể bị mờ hoặc vỡ hạt.")}
                                </p>
                            )}
                        </>
                    ) : (
                        <p className="mt-6 border border-white/15 p-4 text-sm text-white/60">
                            <T text="Chưa có thiết kế cho mặt này." /> <a href="#step-2" className="underline underline-offset-4"><T text="Chọn ở bước 02" /></a>
                        </p>
                    )}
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
                                            aria-describedby={errors.quantities ? "error-quantities" : undefined}
                                            onChange={event => setQuantity(size, event.target.valueAsNumber)}
                                            className="h-11 w-16 border-y border-white/30 bg-transparent text-center font-mono [appearance:textfield] focus-visible:outline-2 focus-visible:outline-white [&::-webkit-inner-spin-button]:appearance-none" />
                                        <button type="button" aria-label={`${t("Thêm")} ${size}`} disabled={value >= MAX_PER_SIZE} className={`${SECONDARY} w-11 px-0`} onClick={() => setQuantity(size, value + 1)}>+</button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                    {errors.quantities && quantity < 1 && <p id="error-quantities" className="mt-3 text-sm text-red-400"><T text={errors.quantities} /></p>}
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

                <Step id="step-5" n="05" title="Xác nhận & gửi yêu cầu">
                    <div className="grid grid-cols-2 gap-3">
                        {SIDES.map(key => (
                            <figure key={key} className="bg-[#0d0d0d]">
                                <GarmentPreview garment={garment} color={color} side={key} state={sides[key]} label={t(SIDE_LABEL[key])} />
                                <figcaption className="p-2 text-xs uppercase tracking-wide text-white/55"><T text={SIDE_LABEL[key]} /></figcaption>
                            </figure>
                        ))}
                    </div>
                    <dl className="mt-5 grid grid-cols-[auto_1fr_auto] gap-x-4 gap-y-2 text-sm">
                        {[
                            ["Loại áo", t(garment.label), "#step-1"],
                            ["Màu áo", t(color.label), "#step-1"],
                            ["Số lượng", `${sizeList} · ${t("tổng")} ${quantity}`, "#step-4"],
                            ...SIDES.map(key => {
                                const art = sides[key].artwork;
                                return [SIDE_LABEL[key], art ? `${art.name} · ${t(placementOf(sides[key].placementId).label)}` : t("Không in"), "#step-2"];
                            }),
                        ].map(([label, value, href]) => (
                            <div key={label} className="contents">
                                <dt className="text-white/55"><T text={label} /></dt>
                                <dd className="min-w-0 break-words">{value}</dd>
                                <dd><a href={href} className="text-white/70 underline underline-offset-4 hover:text-white"><T text="Sửa" /></a></dd>
                            </div>
                        ))}
                        <dt className="text-white/55"><T text="Giá tham khảo" /></dt><dd className="col-span-2">{priceBlock}</dd>
                    </dl>

                    <h3 className="mt-8 text-sm uppercase tracking-wide text-white/60"><T text="Thông tin của bạn" /></h3>
                    <div className="mt-4">
                        <InquiryForm contact={contact} errors={errors} onChange={patch => setContact(prev => ({ ...prev, ...patch }))} />
                    </div>

                    <ol className="mt-8 list-decimal space-y-1 pl-5 text-sm leading-6 text-white/70">
                        <li><T text="Tải ảnh mô phỏng về máy." /></li>
                        <li><T text="Bấm gửi qua Instagram hoặc WhatsApp. Nội dung yêu cầu được soạn sẵn." /></li>
                        <li><T text="Đính kèm ảnh mô phỏng và file thiết kế gốc vào tin nhắn." /></li>
                    </ol>
                    <button type="button" className={`${SECONDARY} mt-4 w-full`} onClick={downloadMockups}><T text="Tải ảnh mô phỏng" /></button>
                    <div className="mt-3 grid gap-3 sm:grid-cols-2">
                        <button type="button" className={`${PRIMARY} min-h-14 text-base`} onClick={() => send("instagram")}><T text="Gửi qua Instagram" /></button>
                        <button type="button" className={`${PRIMARY} min-h-14 text-base`} onClick={() => send("whatsapp")}><T text="Gửi qua WhatsApp" /></button>
                    </div>
                    <div role="status" aria-live="polite">
                        {copied !== null && (
                            <p className="mt-4 border border-white/15 p-4 text-sm leading-6 text-white/80">
                                {t(copied ? "Đã chép nội dung yêu cầu, bạn dán vào khung chat Instagram là xong:" : "Bạn gửi shop nội dung này qua Instagram nhé:")}
                                <span className="mt-2 block whitespace-pre-wrap text-white select-all">{message()}</span>
                            </p>
                        )}
                    </div>
                    <p className="mt-3 text-sm text-white/50"><T text="Đây là yêu cầu báo giá, chưa phải đơn hàng. Shop sẽ nhắn lại để xác nhận thiết kế và giá." /></p>
                </Step>
            </div>

            {browsing && (
                <Catalogue
                    onClose={() => setBrowsing(false)}
                    onContinue={pick => { setBrowsing(false); if (pick) addPick(pick); }}
                />
            )}
            {pending && (
                <dialog
                    ref={element => { if (element && !element.open) element.showModal(); }}
                    onClose={() => setPending(null)}
                    aria-labelledby="replace-title"
                    className="m-auto w-[min(28rem,calc(100vw-2rem))] border border-white/25 bg-[#0d0d0d] p-6 text-white backdrop:bg-black/75"
                >
                    <h2 id="replace-title" className="font-sans! text-lg leading-snug font-bold tracking-normal! normal-case!"><T text="Thay thiết kế bạn đã tải lên?" /></h2>
                    <p className="mt-2 text-sm leading-6 text-white/75">
                        {SIDES.filter(key => pending[key] && sides[key].artwork?.file).map(key => `${t(SIDE_LABEL[key])}: ${sides[key].artwork!.name}`).join(" · ")}
                    </p>
                    <div className="mt-5 flex flex-wrap gap-2">
                        <button type="button" className={PRIMARY} onClick={() => placeAll(pending)}><T text="Thay bằng mẫu này" /></button>
                        <button type="button" className={SECONDARY} onClick={() => setPending(null)}><T text="Giữ thiết kế của tôi" /></button>
                    </div>
                </dialog>
            )}

            <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-4 border-t border-white/15 bg-black px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
                <p className="text-base leading-tight font-semibold">
                    {priceBlock}
                    <span className="block text-sm font-normal text-white/60">{quantity} {t("áo")}</span>
                </p>
                <a href="#step-5" className={PRIMARY}><T text="Gửi yêu cầu" /></a>
            </div>
        </div>
    );
}
