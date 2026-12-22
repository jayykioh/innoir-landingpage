"use client";

import { T, useMarket } from "@/components/Market";
import { phoneHref, siteConfig } from "@/lib/site";
import { Phone, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";

function toMinutes(time: string) {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
}

function isOpenInVietnam(opens: string, closes: string) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Ho_Chi_Minh",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    }).formatToParts(new Date());
    const hour = Number(parts.find(p => p.type === "hour")?.value ?? 0);
    const minute = Number(parts.find(p => p.type === "minute")?.value ?? 0);
    const current = (hour % 24) * 60 + minute;
    return current >= toMinutes(opens) && current < toMinutes(closes);
}

export default function Location() {
    const { t } = useMarket();
    const mapRef = useRef<HTMLDivElement | null>(null);
    const [activeStoreId, setActiveStoreId] = useState<string>(siteConfig.stores[0].id);

    const location = siteConfig.stores.find(store => store.id === activeStoreId) ?? siteConfig.stores[0];

    return (
        <section className="relative w-full bg-background text-white border-grid-b" id="location">
            <div className="container mx-auto px-4 md:px-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-24 py-16 md:py-24">
                    {/* Left: Sticky Details */}
                    <div className="md:col-span-1">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            whileInView={{ opacity: 1, y: 0 }}
                            viewport={{ once: true }}
                            transition={{ duration: 0.6 }}
                            className="sticky top-32 flex flex-col justify-between h-full"
                        >
                            <div>
                                <p className="font-sans text-xs uppercase tracking-[0.3em] text-white/50 mb-8">
                                    <T text="Ghé shop" />
                                </p>
                                <h2 className="text-5xl md:text-4xl lg:text-6xl font-display font-bold uppercase tracking-tighter mb-6 leading-[0.9]">
                                    {location.name.split(" ").map((word, idx) => (
                                        <span key={idx} className="block">{word}</span>
                                    ))}
                                </h2>

                                {/* Store selector */}
                                <div className="flex flex-wrap gap-2 mb-8" role="group" aria-label={t("Chọn cửa hàng")}>
                                    {siteConfig.stores.map(store => {
                                        const isActive = store.id === location.id;
                                        return (
                                            <button
                                                key={store.id}
                                                type="button"
                                                aria-pressed={isActive}
                                                onClick={() => setActiveStoreId(store.id)}
                                                className={`cursor-pointer rounded-full border px-4 py-1.5 text-[10px] md:text-xs font-bold uppercase tracking-wider transition-colors ${isActive ? "border-white bg-white text-black" : "border-white/15 bg-white/5 text-white/70 hover:border-white/40 hover:text-white"}`}
                                            >
                                                {store.name}
                                            </button>
                                        );
                                    })}
                                </div>

                                <div className="font-sans text-sm text-gray-400 w-full">
                                    {/* Address and Hours in 2 columns */}
                                    <div className="grid grid-cols-2 gap-4 md:gap-8 w-full">
                                        <div className="flex flex-col gap-1">
                                            <span className="text-white uppercase tracking-wider text-[10px] md:text-xs mb-1 font-bold"><T text="Địa chỉ" /></span>
                                            <div className="text-gray-200">
                                                {location.lines.map((l, i) => (
                                                    <p key={i}>{l}</p>
                                                ))}
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-1">
                                            <span className="text-white uppercase tracking-wider text-[10px] md:text-xs mb-1 font-bold"><T text="Giờ mở cửa" /></span>
                                            <p><T text="Thứ 2 - Chủ nhật" /></p>
                                            <p>{location.hours.label}</p>
                                        </div>
                                    </div>

                                    {location.id === "aura-compound" && (
                                        <div className="mt-6 divide-y divide-white/20 border-y border-white/20">
                                            {location.phones.map((phone, index) => (
                                                <a key={phone} href={phoneHref(phone)} className="flex items-center justify-between py-3 text-white transition-colors hover:bg-white hover:text-black focus-visible:bg-white focus-visible:text-black">
                                                    <span>
                                                        <span className="flex items-center gap-2 text-xs opacity-75"><Phone size={14} /><T text="Điện thoại" /> {index + 1}</span>
                                                        <span className="mt-1 block text-lg font-semibold xl:text-2xl">{phone}</span>
                                                    </span>
                                                    <ChevronRight size={18} />
                                                </a>
                                            ))}
                                        </div>
                                    )}
                                    <div className="mt-8 flex flex-row items-center gap-2 flex-wrap">
                                        <LiveStatus opens={location.hours.opens} closes={location.hours.closes} />
                                        {location.id === "aura-compound" ? (
                                            <a href={location.mapUrl} target="_blank" rel="noopener noreferrer" className="rounded-full bg-white/5 hover:bg-white/10 border border-white/10 px-4 py-2 text-[10px] md:text-xs font-bold uppercase tracking-wider">
                                                <T text="Xem bản đồ" />
                                            </a>
                                        ) : <button
                                            type="button"
                                            onClick={() => {
                                                if (mapRef.current) {
                                                    mapRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
                                                }
                                            }}
                                            className="cursor-pointer inline-flex items-center justify-center gap-3 px-4 py-2 rounded-full bg-white/5 hover:bg-white/10 border border-white/10 text-[10px] md:text-xs font-bold uppercase tracking-wider transition-colors"
                                        >
                                            <T text="Xem bản đồ" />
                                        </button>}
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    </div>

                    {/* Right: Map */}
                    <div ref={mapRef} className="group md:col-span-2 relative h-125 md:h-150 w-full rounded-2xl overflow-hidden grayscale invert hover:grayscale-0 hover:invert-0 transition-all duration-700 ease-in-out border border-white/10">
                        <iframe
                            key={location.id}
                            src={`https://maps.google.com/maps?q=${encodeURIComponent(location.mapQuery)}&t=&z=17&ie=UTF8&iwloc=&output=embed`}
                            title={`${t("Bản đồ đến")} ${location.name}`}
                            className="absolute inset-0 w-full h-full border-0"
                            loading="lazy"
                            allowFullScreen
                            referrerPolicy="no-referrer-when-downgrade"
                        />
                        {/* Map Overlay to reduce contrast until hover */}
                        <div className="absolute inset-0 bg-black/20 pointer-events-none group-hover:bg-transparent transition-colors" />
                    </div>
                </div>
            </div>
        </section>
    );
}

function LiveStatus({ opens, closes }: { opens: string; closes: string }) {
    const [isOpen, setIsOpen] = useState<boolean | null>(null);

    useEffect(() => {
        const update = () => setIsOpen(isOpenInVietnam(opens, closes));
        update();
        const timer = window.setInterval(update, 60_000);
        return () => window.clearInterval(timer);
    }, [opens, closes]);

    if (isOpen === null) return null;

    return (
        <div className="inline-flex items-center gap-3 px-4 py-2 rounded-full bg-white/5 border border-white/10 backdrop-blur-sm">
            <span className="relative flex h-2.5 w-2.5">
                <span className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${isOpen ? 'bg-green-500' : 'bg-red-500'}`}></span>
                <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${isOpen ? 'bg-green-500' : 'bg-red-500'}`}></span>
            </span>
            <span className="font-sans text-xs uppercase tracking-widest text-white/80 font-bold">
                <T text={isOpen ? 'Đang mở cửa' : 'Đã đóng cửa'} />
            </span>
        </div>
    );
}
