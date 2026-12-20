"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

type Photo = { src: string; alt: string; width: number; height: number };

const icon = "absolute z-10 grid size-12 cursor-pointer place-items-center text-white/40 drop-shadow-[0_0_8px_#000] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white";

// Masonry keeps every photo whole (no crop); the lightbox shows one at full size.
export default function CommunityGrid({ images }: { images: Photo[] }) {
    const [open, setOpen] = useState<number | null>(null);
    const dialogRef = useRef<HTMLDialogElement>(null);
    const step = (direction: 1 | -1) => setOpen(i => i === null ? i : (i + direction + images.length) % images.length);

    useEffect(() => {
        const dialog = dialogRef.current!;
        if (open === null) dialog.close();
        else if (!dialog.open) dialog.showModal();
    }, [open]);

    const photo = open === null ? null : images[open];

    return (
        <>
            <ul className="columns-2 gap-2 px-2 py-2 sm:gap-3 sm:px-3 sm:py-3 md:columns-3 lg:columns-4 2xl:columns-5">
                {images.map((img, i) => (
                    <li key={img.src} className="mb-2 break-inside-avoid sm:mb-3">
                        <button
                            type="button"
                            onClick={() => setOpen(i)}
                            className="group relative block w-full cursor-zoom-in overflow-hidden bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                        >
                            <Image
                                src={img.src}
                                alt={img.alt}
                                width={img.width}
                                height={img.height}
                                sizes="(min-width: 1536px) 20vw, (min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
                                className="h-auto w-full motion-safe:transition-transform motion-safe:duration-700 group-hover:scale-[1.03]"
                            />
                            <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent px-3 pt-8 pb-2 text-left font-mono text-[11px] tracking-widest text-white uppercase opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100">
                                {img.alt}
                            </span>
                        </button>
                    </li>
                ))}
            </ul>

            <dialog
                ref={dialogRef}
                onClose={() => setOpen(null)}
                onClick={event => event.target === event.currentTarget && setOpen(null)}
                onKeyDown={event => {
                    if (event.key === "ArrowRight") step(1);
                    if (event.key === "ArrowLeft") step(-1);
                }}
                aria-label={photo?.alt}
                className="m-0 h-dvh max-h-none w-screen max-w-none bg-black/95 p-0 text-white backdrop:bg-black/80"
            >
                {photo && (
                    <div className="pointer-events-none relative flex h-full items-center justify-center p-4 md:p-12">
                        <Image
                            key={photo.src}
                            src={photo.src}
                            alt={photo.alt}
                            width={photo.width}
                            height={photo.height}
                            sizes="100vw"
                            className="pointer-events-auto max-h-full w-auto object-contain"
                        />
                        <p className="absolute bottom-4 left-4 font-mono text-xs tracking-widest text-white/50 uppercase md:bottom-6 md:left-6">
                            {photo.alt} · {open! + 1}/{images.length}
                        </p>
                    </div>
                )}
                <button type="button" onClick={() => setOpen(null)} aria-label="Close" className={`${icon} top-3 right-2 md:top-5 md:right-4`}>
                    <X size={28} strokeWidth={1.25} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => step(-1)} aria-label="Previous photo" className={`${icon} top-1/2 -translate-y-1/2 left-1 md:left-3`}>
                    <ChevronLeft size={36} strokeWidth={1.25} aria-hidden="true" />
                </button>
                <button type="button" onClick={() => step(1)} aria-label="Next photo" className={`${icon} top-1/2 -translate-y-1/2 right-1 md:right-3`}>
                    <ChevronRight size={36} strokeWidth={1.25} aria-hidden="true" />
                </button>
            </dialog>
        </>
    );
}
