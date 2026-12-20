"use client";

import Image from "next/image";
import { motion } from "framer-motion";
import { T, useMarket } from "@/components/Market";

const STORY = [
    "Lớn lên ở Huế, thời trang chưa bao giờ là một kế hoạch lớn. Chỉ là cảm hứng. Vẽ vời ý tưởng linh tinh, nghịch vải, phối đồ cho vui.",
    "Vào Đà Nẵng đi học thì mọi thứ đổi khác. Thành phố mới, năng lượng mới, nước đi mới. Chỉ với sự tò mò và rất nhiều gan, cậu quyết định mở một shop nhỏ và vừa làm vừa học.",
    "Năng lượng đó vẫn chạy trong INNOIR đến hôm nay. Trẻ, độc lập, làm theo cách của riêng mình. Không vội. Không ồn ào. Chỉ là những món đồ thật cho những ngày thật.",
];

const reveal = {
    initial: { opacity: 0, y: 24 },
    whileInView: { opacity: 1, y: 0 },
    viewport: { once: true, margin: "-80px" },
};

// The whole story reads at once: a typewriter that deletes each paragraph hid it from readers.
export default function IdentityBio() {
    const { t } = useMarket();
    return (
        <section className="border-t border-white/10 bg-background px-4 py-20 text-white md:px-6 md:py-32">
            <div className="mx-auto grid max-w-6xl items-center gap-10 md:grid-cols-[5fr_6fr] md:gap-16 lg:gap-24">
                <motion.figure {...reveal} transition={{ duration: 0.9 }} className="group relative aspect-[3/4] overflow-hidden bg-white/5">
                    <Image
                        src="/photo/owner.jpg"
                        alt={t("Nhà sáng lập INNOIR đứng trước cửa kính shop")}
                        fill
                        sizes="(min-width: 768px) 40vw, 100vw"
                        className="object-cover grayscale transition-[filter] duration-700 group-hover:grayscale-0"
                    />
                    <figcaption className="absolute bottom-3 left-3 font-mono text-[11px] tracking-widest text-white/70 uppercase">
                        <T text="Nhà sáng lập · Đà Nẵng" />
                    </figcaption>
                </motion.figure>

                <div className="space-y-8">
                    <motion.div {...reveal} transition={{ duration: 0.6 }} className="flex items-center gap-4 font-mono text-xs tracking-widest text-white/40 uppercase">
                        <span><T text="Huế" /></span>
                        <span className="h-px w-12 bg-white/20" />
                        <span><T text="Đà Nẵng" /></span>
                    </motion.div>

                    <motion.h2 {...reveal} transition={{ duration: 0.7, delay: 0.05 }} className="text-balance text-3xl leading-tight font-bold uppercase md:text-5xl">
                        <T text="Bắt đầu từ một cậu nhóc lặng lẽ mê quần áo." />
                    </motion.h2>

                    <div className="max-w-xl space-y-5 text-base leading-relaxed text-white/70 md:text-lg">
                        {STORY.map((paragraph, i) => (
                            <motion.p key={i} {...reveal} transition={{ duration: 0.7, delay: 0.1 + i * 0.08 }} className="text-pretty">
                                <T text={paragraph} />
                            </motion.p>
                        ))}
                    </div>

                    <div className="flex items-center gap-4 border-t border-white/10 pt-6 font-mono text-xs tracking-widest text-white/40 uppercase">
                        <span>Est. 2025</span>
                        <span className="h-px flex-1 bg-white/10" />
                        <span><T text="An Thượng, Đà Nẵng" /></span>
                    </div>
                </div>
            </div>
        </section>
    );
}
