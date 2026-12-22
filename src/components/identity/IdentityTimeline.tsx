"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { T, useMarket } from "@/components/Market";

gsap.registerPlugin(ScrollTrigger);

type Photo = { src: string; alt: string };
type Milestone = {
    label: string;
    title: string;
    body: string[];
    image?: { photos: Photo[]; side: "left" | "right" };
    gallery?: { label: string; photos: { src: string; ratio: string }[] };
};

const MILESTONES: Milestone[] = [
    {
        label: "12.2025 / THE IDEA",
        title: "BA ĐỨA TRẺ TỪ HUẾ. MỘT Ý TƯỞNG CÓ PHẦN LIỀU LĨNH.",
        body: [
            "Tháng 12 năm 2025, câu chuyện bắt đầu có thêm hai người.",
            "Lực (Jeckyoh) và Tài (Typer). Hai thằng bạn từ thuở còn bé, những người đã biết nhau từ rất lâu trước khi cái tên INNOIR xuất hiện.",
            "Từ những câu chuyện vu vơ về quần áo, về tương lai, cả ba bắt đầu ngồi lại và nghiêm túc nghĩ về một cửa hàng của riêng mình.",
            "Một nơi có những món đồ mình thích mặc. Một không gian mà bạn bè có thể ghé qua, ngồi chơi và cảm thấy thoải mái là chính mình.",
            "Nhưng còn trẻ, có nhau, vậy thì cứ thử.",
            "INNOIR bắt đầu từ đó.",
        ],
        image: {
            side: "right",
            photos: [
                { src: "/photo/identity/timeline/founders-street.jpg", alt: "Ba người bạn trên phố về đêm" },
                { src: "/photo/identity/timeline/founders.jpg", alt: "Ba người bạn khởi đầu INNOIR" },
            ],
        },
    },
    {
        label: "05.2026 / BUILT BY FRIENDS",
        title: "MỘT CỬA HÀNG ĐƯỢC DỰNG NÊN BỞI NHỮNG NGƯỜI BẠN.",
        body: [
            "Năm tháng sau, những ý tưởng trên giấy bắt đầu có hình hài.",
            "Một mặt bằng ở An Thượng, Đà Nẵng. Những bức tường còn trống, những góc chưa biết sẽ đặt gì và hàng tá công việc phải làm trước ngày mở cửa.",
            "Rồi anh em kéo đến.",
            "Bờm, Trường, Chuột và những người bạn đã dành thời gian, công sức để cùng tụi mình hoàn thiện từng chút một.",
            "Người phụ một tay, người góp một ý. Có những ngày làm nhiều hơn nói, cũng có những hôm tiếng cười át cả tiếng làm việc.",
            "Một phần của mỗi người vẫn ở lại trong căn phòng này.",
        ],
        gallery: {
            label: "Anh em cùng dựng cửa hàng INNOIR",
            photos: ["3/4", "3/4", "9/16", "4/3", "3/4"].map((ratio, i) => ({
                src: `/photo/identity/timeline/build-0${i + 1}.jpg`, ratio,
            })),
        },
    },
    {
        label: "06.2026 / OPEN DOORS",
        title: "NGÀY ĐẦU TIÊN MỞ CỬA.",
        body: [
            "Tháng 6 năm 2026, INNOIR chính thức mở cửa tại Đà Nẵng.",
            "Sau nửa năm kể từ những cuộc trò chuyện đầu tiên, cuối cùng cũng có một nơi để treo những chiếc áo của mình lên, bật nhạc và đón những người đầu tiên bước vào.",
            "Có bạn bè. Có những gương mặt lần đầu gặp. Có cả những người tình cờ đi ngang rồi quyết định ghé lại.",
            "Từ hôm đó, câu chuyện của INNOIR bắt đầu có thêm những người khác ngoài tụi mình.",
            "Và cánh cửa ấy vẫn mở cho đến hôm nay.",
        ],
        gallery: {
            label: "NGÀY ĐẦU TIÊN MỞ CỬA.",
            photos: [
                { src: "/photo/identity/timeline/opening-37.jpg", ratio: "3/4" },
                { src: "/photo/identity/timeline/opening-41.jpg", ratio: "3/4" },
                { src: "/photo/identity/timeline/opening-87.jpg", ratio: "3/2" },
                { src: "/photo/identity/timeline/opening-88.jpg", ratio: "2/3" },
                { src: "/photo/identity/timeline/opening-90.jpg", ratio: "3/2" },
            ],
        },
    },
    {
        label: "NOW / STILL IN THE MAKING",
        title: "VẪN ĐANG LỚN LÊN.",
        body: [
            "Đến hôm nay, tụi mình vẫn đang học.",
            "Học cách làm ra một chiếc áo tốt hơn. Học cách lắng nghe những người mặc nó. Học cách giữ được cái chất ban đầu trong khi mọi thứ xung quanh liên tục thay đổi.",
            "Có người biết đến tụi mình qua một chiếc áo. Có người qua một người bạn. Có người chỉ đơn giản là ghé vào một ngày nào đó rồi trở thành một phần quen thuộc của nơi này.",
            "Và nếu mày đang đọc đến đây, có lẽ câu chuyện ấy cũng đã có thêm mày.",
        ],
        gallery: {
            label: "Khách ghé INNOIR Store, Đà Nẵng",
            photos: [
                { src: "/photo/identity/timeline/growing-18.jpg", ratio: "4/3" },
                { src: "/photo/identity/timeline/growing-22.jpg", ratio: "3/4" },
                { src: "/photo/identity/timeline/growing-27.jpg", ratio: "4/3" },
                { src: "/photo/identity/timeline/growing-28.jpg", ratio: "4/3" },
                { src: "/photo/identity/timeline/growing-29.jpg", ratio: "4/3" },
                { src: "/photo/identity/timeline/growing-30.jpg", ratio: "3/4" },
                { src: "/photo/identity/timeline/growing-45.jpg", ratio: "3/4" },
            ],
        },
    },
];

const DASHES = 10;

function TimelineGallery({ label, photos }: NonNullable<Milestone["gallery"]>) {
    const row = useRef<HTMLDivElement>(null);
    const { t } = useMarket();
    const arrow = "absolute top-1/2 z-10 grid size-12 -translate-y-1/2 cursor-pointer place-items-center text-white/40 drop-shadow-[0_0_8px_#000] transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-white";

    function step(direction: number) {
        const el = row.current!;
        const end = el.scrollWidth - el.clientWidth;
        if (direction < 0 && el.scrollLeft <= 1) el.scrollTo({ left: end });
        else if (direction > 0 && el.scrollLeft >= end - 1) el.scrollTo({ left: 0 });
        else el.scrollBy({ left: direction * el.clientWidth * 0.8 });
    }

    return (
        <div role="region" aria-label={t(label)} className="relative mt-16 bg-background md:mt-24">
            <div ref={row} tabIndex={0} className="flex gap-4 overflow-x-auto p-4 [scrollbar-width:none] motion-safe:scroll-smooth md:gap-8 md:px-[5vw] [&::-webkit-scrollbar]:hidden">
                {photos.map((photo, i) => (
                    <div key={photo.src} style={{ aspectRatio: photo.ratio }} className="relative h-[68vw] shrink-0 overflow-hidden bg-white/5 md:h-[65vh]">
                        <Image src={photo.src} alt={`${t(label)} ${i + 1}`} fill sizes="(min-width: 768px) 60vw, 100vw" className="object-cover grayscale" />
                    </div>
                ))}
            </div>
            <button type="button" onClick={() => step(-1)} aria-label={t("Ảnh trước")} className={`${arrow} left-1 md:left-3`}>
                <ChevronLeft size={36} strokeWidth={1.25} aria-hidden="true" />
            </button>
            <button type="button" onClick={() => step(1)} aria-label={t("Ảnh tiếp theo")} className={`${arrow} right-1 md:right-3`}>
                <ChevronRight size={36} strokeWidth={1.25} aria-hidden="true" />
            </button>
        </div>
    );
}

export default function IdentityTimeline() {
    const root = useRef<HTMLElement>(null);
    const { t, market } = useMarket();

    // useEffect, not useGSAP: ScrollReveal's cleanup kills every ScrollTrigger on the page, and on
    // client navigation it runs after layout effects, which would take this timeline down with it.
    useEffect(() => {
        const mm = gsap.matchMedia(root);

        mm.add("(prefers-reduced-motion: no-preference)", () => {
            gsap.from("[data-thread]", {
                scaleY: 0,
                ease: "none",
                scrollTrigger: { trigger: "[data-story]", start: "top center", end: "bottom center", scrub: true },
            });
            gsap.from("[data-dash]", {
                scaleY: 0,
                ease: "none",
                stagger: 0.5,
                scrollTrigger: { trigger: "[data-tail]", start: "top center", end: "bottom center", scrub: true },
            });
            gsap.utils.toArray<HTMLElement>("[data-dot]").forEach((dot) => {
                gsap.from(dot, {
                    backgroundColor: "#050505",
                    borderColor: "rgba(255,255,255,0.3)",
                    scale: 0.7,
                    duration: 0.3,
                    scrollTrigger: { trigger: dot, start: "center center", toggleActions: "play none none reverse" },
                });
            });
            gsap.utils.toArray<HTMLElement>("[data-fade]").forEach((el) => {
                gsap.from(el, { opacity: 0, y: 24, duration: 0.8, ease: "power2.out", scrollTrigger: { trigger: el, start: "top 85%" } });
            });
            gsap.utils.toArray<HTMLElement>("[data-photo]").forEach((el) => {
                gsap.from(el.querySelector("img"), {
                    opacity: 0,
                    scale: 1.06,
                    duration: 1.2,
                    ease: "power2.out",
                    scrollTrigger: { trigger: el, start: "top 80%" },
                });
            });
        });

        return () => mm.revert();
    }, [market.locale]); // text length changes with the language, so trigger positions do too

    return (
        <section ref={root} id="timeline" className="bg-background text-white">
            <div data-story className="relative pb-24 md:pb-32">
                <div data-thread aria-hidden="true" className="absolute inset-y-0 left-4 w-px origin-top bg-white md:left-1/2" />

                {MILESTONES.map(({ label, title, body, image, gallery }) => {
                    const heading = (
                        <>
                            <p data-fade className="font-mono text-xs tracking-widest text-white/50 uppercase">{label}</p>
                            <h2 data-fade className="mt-6 text-3xl leading-tight font-bold text-balance uppercase font-display lg:text-5xl">
                                <T text={title} />
                            </h2>
                        </>
                    );
                    const story = (
                        <div className="max-w-xl space-y-5 text-base leading-relaxed text-white/70 md:text-lg">
                            {body.map((paragraph) => (
                                <p key={paragraph} data-fade className="text-pretty"><T text={paragraph} /></p>
                            ))}
                        </div>
                    );
                    return (
                        <div key={label} className="pt-24 md:pt-40">
                            <div className="relative">
                                <span data-dot aria-hidden="true" className="absolute top-0.5 left-4 -ml-[5px] size-[11px] rounded-full border border-white bg-white md:left-1/2" />
                                <div className="mx-auto grid max-w-6xl gap-10 pr-4 pl-10 md:grid-cols-2 md:gap-24 md:px-6 lg:gap-32">
                                    {image ? (
                                        <>
                                            <div className={image.side === "left" ? "md:order-2" : ""}>
                                                {heading}
                                                <div className="mt-8">{story}</div>
                                            </div>
                                            <div className="grid gap-4 self-center">
                                                {image.photos.map((photo) => (
                                                    <div key={photo.src} data-photo className="relative aspect-[4/3] only:aspect-[4/5] overflow-hidden bg-white/5">
                                                        <Image src={photo.src} alt={t(photo.alt)} fill sizes="(min-width: 768px) 40vw, 100vw" className="object-cover grayscale" />
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    ) : (
                                        <>
                                            <div>{heading}</div>
                                            {story}
                                        </>
                                    )}
                                </div>
                            </div>

                            {gallery && <TimelineGallery {...gallery} />}
                        </div>
                    );
                })}
            </div>

            {/* The thread is not tied off: it breaks into dashes that fade out. */}
            <div data-tail aria-hidden="true" className="relative h-48 md:h-64">
                {Array.from({ length: DASHES }, (_, i) => (
                    <span
                        key={i}
                        data-dash
                        className="absolute left-4 h-[5%] w-px origin-top bg-white md:left-1/2"
                        style={{ top: `${(i + 0.5) * (100 / DASHES)}%`, opacity: 1 - i / DASHES }}
                    />
                ))}
            </div>

            <div className="px-4 py-20 text-center md:px-6 md:py-32">
                <p data-fade className="text-4xl leading-tight font-bold text-balance uppercase font-display md:text-6xl lg:text-7xl">
                    <span className="block"><T text="VẪN LÀ TỤI MÌNH." /></span>
                    <span className="block"><T text="CHỈ LÀ ĐÔNG HƠN MỘT CHÚT." /></span>
                </p>
                <p data-fade className="mt-12 font-mono text-xs leading-loose tracking-widest text-white/50 uppercase">
                    INNOIR® — FROM HUẾ TO ĐÀ NẴNG.<br />2025 — ONGOING.
                </p>
            </div>
        </section>
    );
}
