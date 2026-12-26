"use client";

import dynamic from "next/dynamic";
import { useLenis } from "lenis/react";
import { useRef, type ReactNode } from "react";
import PrintingCustomizer from "@/components/service/customizer/PrintingCustomizer";
import type { Pick } from "@/data/printing";

const Catalogue = dynamic(() => import("./Catalogue"), { ssr: false });

/** The book, and under it the bench where a print chosen from it goes on a tee. */
export default function CatalogueLauncher({ children }: { children: ReactNode }) {
    const lenis = useLenis();
    const add = useRef<(pick: Pick) => void>(null);

    const design = async (pick: Pick | null) => {
        if (pick) add.current?.(pick);
        if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
        const studio = document.getElementById("studio")!;
        if (lenis) lenis.scrollTo(studio, { offset: -76 }); // the fixed header
        else studio.scrollIntoView();
    };

    return (
        <>
            <section className="mx-auto grid max-w-[1680px] items-center gap-28 px-5 pt-28 pb-16 md:px-10 lg:grid-cols-[1fr_2fr] lg:gap-[3vw]">
                {children}
                <div className="@container min-w-0">
                    <div className="relative aspect-[4/5] @min-[520px]:aspect-[4/3]">
                        <Catalogue onContinue={design} />
                    </div>
                </div>
            </section>
            <PrintingCustomizer addRef={add} />
        </>
    );
}
