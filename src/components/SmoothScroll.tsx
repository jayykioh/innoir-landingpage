"use client";

import { ReactLenis, useLenis } from "lenis/react";
import { usePathname } from "next/navigation";
import { ReactNode, useEffect } from "react";

export function SmoothScroll({ children }: { children: ReactNode }) {
    return (
        <ReactLenis root options={{ lerp: 0.1, duration: 1.5, smoothWheel: true }}>
            <ScrollHandler />
            {children}
        </ReactLenis>
    );
}

function ScrollHandler() {
    const pathname = usePathname();
    const lenis = useLenis();

    useEffect(() => {
        if (lenis) {
            // Keep links such as /#location working when they come from another page.
            const target = window.location.hash && document.getElementById(window.location.hash.slice(1));
            // Lenis still holds the previous page height here and would stop short of the target.
            lenis.resize();
            lenis.scrollTo(target || 0, { immediate: true });
        }
    }, [pathname, lenis]);

    return null;
}
