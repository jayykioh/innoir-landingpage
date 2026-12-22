"use client";

import Image from "next/image";
import { useEffect, useRef } from "react";
import { useLenis } from "lenis/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMarket } from "@/components/Market";
import { altOf, archiveNumber, type CommunityPhoto } from "@/data/community";

const icon = "absolute z-10 grid size-12 cursor-pointer place-items-center text-white/50 drop-shadow-[0_0_8px_#000] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white";
const SWIPE = 48;

export default function Lightbox({ photos, open, onChange }: { photos: CommunityPhoto[]; open: number | null; onChange: (index: number | null) => void }) {
    const { t } = useMarket();
    const lenis = useLenis();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const touch = useRef<{ x: number; y: number } | null>(null);
    const isOpen = open !== null;
    const photo = isOpen ? photos[open] : null;
    const step = (direction: 1 | -1) => { if (isOpen) onChange((open + direction + photos.length) % photos.length); };

    useEffect(() => {
        const dialog = dialogRef.current!;
        if (!isOpen) return;
        dialog.showModal();
        lenis?.stop(); // the page must not scroll behind the photo
        return () => {
            dialog.close();
            lenis?.start();
        };
    }, [isOpen, lenis]);

    return (
        <dialog
            ref={dialogRef}
            onCancel={(event) => { event.preventDefault(); onChange(null); }}
            onClick={(event) => event.target === event.currentTarget && onChange(null)}
            onKeyDown={(event) => {
                if (event.key === "ArrowRight") step(1);
                if (event.key === "ArrowLeft") step(-1);
            }}
            onTouchStart={(event) => { touch.current = event.touches.length === 1 ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null; }}
            onTouchEnd={(event) => {
                if (!touch.current || event.touches.length) return;
                const x = event.changedTouches[0].clientX - touch.current.x;
                const y = event.changedTouches[0].clientY - touch.current.y;
                if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y)) step(x < 0 ? 1 : -1);
            }}
            aria-label={photo ? t(altOf(photo)) : undefined}
            className="m-0 h-dvh max-h-none w-screen max-w-none overscroll-contain bg-black/95 p-0 text-white backdrop:bg-black/80"
        >
            {photo && (
                <div className="pointer-events-none flex h-full items-center justify-center px-0 py-16 md:px-20 md:py-12">
                    {photo.video ? (
                        <video key={photo.src} src={photo.video} poster={photo.src} controls autoPlay playsInline className="pointer-events-auto max-h-full max-w-full" />
                    ) : (
                        <Image key={photo.src} src={photo.src} alt={t(altOf(photo))} width={photo.width} height={photo.height} sizes="100vw" loading="eager" className="pointer-events-auto h-auto max-h-full w-auto max-w-full bg-white/5 object-contain" />
                    )}
                    <p className="absolute bottom-5 left-4 font-mono text-xs tracking-widest text-white/60 uppercase md:left-6">
                        No.{archiveNumber(photo)}{photo.date && ` — ${photo.date.split("-").reverse().join(".")}`}
                    </p>
                </div>
            )}
            <button type="button" onClick={() => onChange(null)} aria-label={t("Đóng ảnh")} className={`${icon} top-2 right-1 md:top-4 md:right-3`}><X size={28} strokeWidth={1.25} aria-hidden="true" /></button>
            <button type="button" onClick={() => step(-1)} aria-label={t("Ảnh trước")} className={`${icon} top-1/2 left-1 -translate-y-1/2 md:left-3`}><ChevronLeft size={36} strokeWidth={1.25} aria-hidden="true" /></button>
            <button type="button" onClick={() => step(1)} aria-label={t("Ảnh tiếp theo")} className={`${icon} top-1/2 right-1 -translate-y-1/2 md:right-3`}><ChevronRight size={36} strokeWidth={1.25} aria-hidden="true" /></button>
        </dialog>
    );
}
