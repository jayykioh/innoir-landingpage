"use client";

import { useEffect, useSyncExternalStore, type RefObject } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useMarket } from "@/components/Market";

gsap.registerPlugin(ScrollTrigger);

const REDUCED = "(prefers-reduced-motion: reduce)";
export const MOTION_OK = "(prefers-reduced-motion: no-preference)";

export function useReducedMotion() {
    return useSyncExternalStore(
        (onChange) => {
            const query = window.matchMedia(REDUCED);
            query.addEventListener("change", onChange);
            return () => query.removeEventListener("change", onChange);
        },
        () => window.matchMedia(REDUCED).matches,
        () => false,
    );
}

// useEffect, not useGSAP: ScrollReveal's cleanup kills every ScrollTrigger on the page, and on client
// navigation it runs after layout effects, which would take these animations down with it.
export function useReveal(root: RefObject<HTMLElement | null>) {
    const { market } = useMarket();
    useEffect(() => {
        const mm = gsap.matchMedia(root);
        mm.add(MOTION_OK, () => {
            gsap.utils.toArray<HTMLElement>("[data-lines]").forEach((el) => {
                gsap.from(el.querySelectorAll("[data-line]"), {
                    yPercent: 110, duration: 1.1, stagger: 0.12, ease: "power3.out",
                    scrollTrigger: { trigger: el, start: "top 85%" },
                });
            });
            gsap.utils.toArray<HTMLElement>("[data-fade]").forEach((el) => {
                gsap.from(el, { opacity: 0, y: 24, duration: 0.9, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 88%" } });
            });
        });
        return () => mm.revert();
    }, [root, market.locale]); // text length changes with the language, so trigger positions do too
}

/** Heading lines that rise out of a mask. The padding keeps Vietnamese accents inside it. */
export function Lines({ lines }: { lines: string[] }) {
    return lines.map((line) => (
        <span key={line} className="-mt-[0.15em] block overflow-clip pt-[0.15em] pb-[0.08em]">
            <span data-line className="block">{line} </span>
        </span>
    ));
}
