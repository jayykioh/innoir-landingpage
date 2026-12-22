"use client";

import { useMarket } from "@/components/Market";
import {
    motion,
    useMotionTemplate,
    useScroll,
    useTransform,
} from "framer-motion";
import React, { useRef } from "react";

const FAQS = [
    {
        q: "Đặt hàng như thế nào?",
        a: "Bạn mở trang sản phẩm, chọn size rồi bấm đặt qua Instagram hoặc Facebook. Shop xác nhận đơn với bạn qua tin nhắn.",
    },
    {
        q: "Chọn size sao cho vừa?",
        a: "Áo INNOIR có form rộng. Nếu chưa chắc, bạn nhắn chiều cao và cân nặng để shop tư vấn.",
    },
    {
        q: "Shop có giao hàng không?",
        a: "Shop ưu tiên giao trong Đà Nẵng. Giao toàn quốc tùy từng đợt hàng, bạn nhắn shop để hỏi trước.",
    },
    {
        q: "Shop ở đâu?",
        a: "D13 An Thượng 34, Đà Nẵng. Bạn có thể ghé xem và mua trực tiếp.",
    },
    {
        q: "Khi nào có hàng mới?",
        a: "INNOIR ra hàng theo từng đợt số lượng ít. Thông tin được đăng trên các kênh của shop.",
    },
];

export default function OrderingFAQ() {
    const { t } = useMarket();
    const targetRef = useRef<HTMLDivElement | null>(null);
    const { scrollYProgress } = useScroll({
        target: targetRef,
        // Start animating when the top of the section hits the top of the viewport
        // Stop animating when the bottom of the section hits the bottom of the viewport
        offset: ["start start", "end end"],
    });

    // Maps scroll progress to vertical translation (Y axis).
    // Starting low (+800px) and scrolling very high (-1400px) creates the sweeping effect.
    const yMotionValue = useTransform(scrollYProgress, [0, 1], [800, -1400]);

    // Combining the rotateX for perspective tilt and the interpolated Y translation
    const transform = useMotionTemplate`rotateX(35deg) translateY(${yMotionValue}px) translateZ(10px)`;

    return (
        <section
            ref={targetRef}
            className="relative z-0 h-[350vh] w-full bg-background text-white border-grid-b"
            id="faq"
        >
            {/* Scroll Indication Header */}
            <div className="absolute left-1/2 top-[5%] grid -translate-x-1/2 content-start justify-items-center gap-4 text-center z-10 pointer-events-none">
                <span className="relative max-w-[18ch] text-[10px] sm:text-xs uppercase tracking-[0.3em] leading-tight text-white/50 after:absolute after:left-1/2 after:top-full after:mt-4 after:h-16 after:w-px after:bg-gradient-to-b after:from-white/50 after:to-transparent after:content-['']">
                    {t("Cuộn xuống")} · FAQ
                </span>
            </div>

            {/* Sticky 3D Scene */}
            <div
                className="sticky top-0 mx-auto flex h-screen items-center justify-center bg-transparent overflow-hidden px-4 md:px-8"
                style={{
                    transformStyle: "preserve-3d",
                    perspective: "600px",
                }}
            >
                <motion.div
                    style={{
                        transformStyle: "preserve-3d",
                        transform,
                    }}
                    className="w-full max-w-4xl text-center flex flex-col gap-16 sm:gap-24 pt-[40vh] pb-[40vh]"
                >
                    {FAQS.map((faq, index) => (
                        <div key={index} className="flex flex-col gap-4 sm:gap-6">
                            <h3 className="font-display text-2xl sm:text-4xl md:text-5xl lg:text-7xl font-bold tracking-tighter text-white uppercase leading-[0.9] drop-shadow-2xl">
                                {t(faq.q)}
                            </h3>
                            <p className="font-sans text-xs sm:text-sm md:text-base lg:text-xl text-white/50 max-w-2xl mx-auto leading-relaxed">
                                {t(faq.a)}
                            </p>
                        </div>
                    ))}
                </motion.div>

                {/* Vertical Fade Gradients to obscure text smoothly as it enters/exits */}
                <div className="absolute bottom-0 left-0 h-[30vh] w-full bg-gradient-to-t from-background via-background/80 to-transparent pointer-events-none z-10" />
                <div className="absolute top-0 left-0 h-[25vh] w-full bg-gradient-to-b from-background via-background/80 to-transparent pointer-events-none z-10" />
            </div>
        </section>
    );
}
