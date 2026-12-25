"use client";

import dynamic from "next/dynamic";
import { useRef, type ReactNode } from "react";
import { useLenis } from "lenis/react";
import type { Pick } from "@/data/printing";
import PrintingCustomizer from "../customizer/PrintingCustomizer";

const Catalogue = dynamic(() => import("./Catalogue"), { ssr: false });

export default function CatalogueLauncher({ children }: { children: ReactNode }) {
    const lenis = useLenis();
    const studio = useRef<HTMLDivElement>(null);
    const add = useRef<(pick: Pick) => void>(null);

    function customize(pick: Pick | null) {
        if (document.fullscreenElement) void document.exitFullscreen();
        if (pick) add.current?.(pick);
        studio.current?.focus({ preventScroll: true });
        if (lenis) lenis.scrollTo("#studio", { offset: -80 });
        else studio.current?.scrollIntoView();
    }

    return (
        <>
            <section className="mx-auto grid max-w-[1680px] items-center gap-16 px-5 pt-28 pb-16 md:px-10 lg:grid-cols-[1fr_2fr] lg:gap-[3vw]">
                {children}
                <div className="@container min-w-0">
                    <div className="relative aspect-[4/5] bg-[radial-gradient(closest-side,#2b2b2a,transparent)] @min-[520px]:aspect-[4/3]">
                        <Catalogue inline onContinue={customize} />
                    </div>
                </div>
            </section>
            <div id="studio" ref={studio} tabIndex={-1} className="scroll-mt-20 border-t border-white/15 outline-none">
                <PrintingCustomizer addRef={add} />
            </div>
        </>
    );
}
