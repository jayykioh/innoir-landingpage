"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { T } from "./Market";
import { useReducedMotion } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import BlurText from "./BlurText";

const portraits = [
    [3394, "Apocalypse INNOIR Worldwide"],
    [3504, "INNOIR — Hoodie / 01"],
    [3133, "INNOIR — Á Đù / 01"],
    [3155, "INNOIR — Beanie"],
    [3476, "INNOIR — Á Đù / 02"],
    [3525, "INNOIR — Hoodie / 02"],
] as const;

function StudioPhotos() {
    const reduced = useReducedMotion();
    const [index, setIndex] = useState(0);
    const loaded = useRef(new Set<number>());

    useEffect(() => {
        if (reduced) return;
        const timer = window.setInterval(() => {
            for (let step = 1; step < portraits.length; step++) {
                const next = (index + step) % portraits.length;
                if (loaded.current.has(next)) {
                    setIndex(next);
                    break;
                }
            }
        }, 3000);
        return () => window.clearInterval(timer);
    }, [index, reduced]);

    return (
        <div className="absolute inset-0 overflow-hidden bg-background">
            {portraits.map(([id, alt], i) => (
                <Image
                    key={id}
                    src={`/photo/studio/DSCF${id}.webp`}
                    alt={alt}
                    aria-hidden={index !== i}
                    fill
                    unoptimized
                    loading="eager"
                    fetchPriority={i === 0 ? "high" : "low"}
                    onLoad={() => loaded.current.add(i)}
                    className={`object-cover object-[center_24%] motion-safe:transition-opacity motion-safe:duration-700 ${i === index ? "opacity-100" : "opacity-0"}`}
                />
            ))}
        </div>
    );
}

export default function Hero() {
    const containerRef = useRef(null);
    const textRef = useRef(null);
    const imageRef = useRef(null);

    useEffect(() => {
        gsap.registerPlugin(ScrollTrigger);

        const tl = gsap.timeline({
            scrollTrigger: {
                trigger: containerRef.current,
                start: "top top",
                end: "bottom top",
                scrub: true,
            }
        });

        tl.to(textRef.current, { y: 100 }, 0);
        tl.to(imageRef.current, { y: -50 }, 0);

        // Intro Animation
        const introTl = gsap.timeline();

        // Initial States
        gsap.set(textRef.current, { scale: 0.8, filter: "blur(10px)", opacity: 0, willChange: "transform, opacity, filter" });
        gsap.set(imageRef.current, { opacity: 0, scale: 1.1, willChange: "transform, opacity" });
        gsap.set(".hero-floating-text", { opacity: 0, y: 20, willChange: "transform, opacity" });

        // Animation Sequence
        introTl.to(textRef.current, {
            scale: 1,
            filter: "blur(0px)",
            opacity: 1,
            duration: 1.5,
            ease: "power3.out"
        })
            .to(imageRef.current, {
                opacity: 1,
                scale: 1,
                duration: 1.5,
                ease: "power2.out"
            }, "-=0.5")
            .to(".hero-floating-text", {
                opacity: 1,
                y: 0,
                duration: 1,
            }, "<");

        return () => {
            tl.scrollTrigger?.kill();
            tl.kill();
            introTl.kill();
        };
    }, []);

    return (
        <section
            ref={containerRef}
            className="relative w-full h-[100dvh] flex items-center justify-center overflow-hidden bg-background pt-32 pb-8 md:pt-20 md:pb-0"
        >
            {/* Layer 1: Massive Text (Mobile: Top z-20, Desktop: Behind z-0) */}
            <div
                ref={textRef}
                className="absolute top-20 z-20 md:top-auto md:z-0 w-full text-center pointer-events-none"
            >
                <h1 className="text-[min(18vw,9dvh)] md:text-[15vw] leading-[0.9] font-display font-black tracking-tighter text-white mix-blend-difference">
                    INNOIR
                </h1>
            </div>

            <div
                ref={imageRef}
                className="relative z-10 w-[90vw] md:w-[35vw] aspect-[2/3] max-h-full"
            >
                <StudioPhotos />
            </div>

            <a
                href="#outfits"
                className="hero-scroll absolute left-1/2 z-30 flex size-12 -translate-x-1/2 items-center justify-center text-white"
            >
                <span className="sr-only"><T text="Cuộn xuống" /></span>
                <ChevronDown aria-hidden="true" size={26} strokeWidth={1.5} />
            </a>

            <div className="hero-floating-text absolute bottom-20 right-20 z-20 hidden md:block">
                <BlurText
                    text="Da Nang • Est. 2025"
                    delay={100}
                    animateBy="letters"
                    direction="bottom"
                    className="font-mono text-xs md:text-sm text-white tracking-widest uppercase"
                />
            </div>
        </section>
    );
}
