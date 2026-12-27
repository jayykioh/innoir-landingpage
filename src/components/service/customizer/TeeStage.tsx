"use client";

import dynamic from "next/dynamic";
import { Component, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { T } from "@/components/Market";
import type { StageProps } from "./TeeScene";

const TeeScene = dynamic(() => import("./TeeScene"), { ssr: false });

/** No WebGL, or the model did not arrive: say so instead of taking the page down. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    render() {
        return this.state.failed
            ? <p role="alert" className="absolute inset-0 grid place-items-center px-6 text-center text-white/70"><T text="Không mở được áo 3D trên trình duyệt này. Thử Chrome hoặc Safari bản mới." /></p>
            : this.props.children;
    }
}

export default function TeeStage(props: StageProps) {
    // The wheel zooms once the tee has been touched; until then it scrolls the page.
    const [awake, setAwake] = useState(false);
    const box = useRef<HTMLDivElement>(null);
    const [seen, setSeen] = useState(false);
    useEffect(() => {
        const watch = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting));
        watch.observe(box.current!);
        return () => watch.disconnect();
    }, []);
    return (
        <div ref={box} className="group absolute inset-x-0 -top-16 bottom-0 max-lg:bottom-20" data-lenis-prevent-wheel={awake || undefined}
            onPointerDownCapture={() => setAwake(true)} onPointerLeave={event => { if (event.pointerType === "mouse" && !event.buttons) setAwake(false); }}>
            <Guard><Suspense><TeeScene {...props} awake={awake} seen={seen} /></Suspense></Guard>
        </div>
    );
}
