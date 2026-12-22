"use client";

import { useRef } from "react";
import { T, useMarket } from "@/components/Market";
import { Lines, useReveal } from "./motion";

export const STORIES = [
    {
        title: ["CÓ NHỮNG NGƯỜI", "CHỈ GHÉ QUA MỘT LẦN."],
        body: [
            "Có người ghé vào vì thấy một chiếc áo đẹp. Có người chỉ muốn xem thử bên trong có gì. Có người đến từ một nơi cách đây hàng nghìn cây số.",
            "Có thể tụi mình sẽ chẳng gặp lại nhau. Nhưng ít nhất, đã từng có một tấm hình chung ở Đà Nẵng.",
        ],
    },
    {
        title: ["TỪ KHÁCH LẠ,", "THÀNH NGƯỜI QUEN."],
        body: [
            "Một chiếc áo có thể là lý do để bắt đầu một cuộc trò chuyện.",
            "Rồi từ chuyện quần áo, tụi mình nói về âm nhạc, bóng đá, những chuyến đi và cả những dự định còn đang dang dở.",
            "Có những người ghé lần đầu để mua đồ. Những lần sau, họ ghé chỉ để ngồi chơi.",
        ],
    },
    {
        title: ["MỖI NGƯỜI MỘT CÁCH MẶC.", "MỖI NGƯỜI MỘT CÂU CHUYỆN."],
        body: [
            "Tụi mình làm ra những chiếc áo. Còn bạn quyết định sẽ mặc nó như thế nào, đi đâu và cùng ai.",
            "Và có lẽ đó cũng là phần thú vị nhất của việc làm quần áo.",
        ],
    },
];

export default function LittleStory({ index }: { index: number }) {
    const root = useRef<HTMLDivElement>(null);
    const { t } = useMarket();
    const { title, body } = STORIES[index];
    useReveal(root);
    return (
        <div ref={root} className="px-4 py-24 md:px-6 md:py-48">
            <h3 data-lines className={`text-[7.4vw] leading-[1.12] text-balance md:text-[5.2vw] ${index % 2 ? "md:text-right" : ""}`}>
                <Lines lines={title.map(t)} />
            </h3>
            <div className={`mt-10 max-w-lg space-y-5 text-base leading-relaxed text-white/70 md:mt-16 md:text-lg ${index % 2 ? "md:ml-[8vw]" : "md:ml-[50vw]"}`}>
                {body.map((paragraph) => <p key={paragraph} data-fade className="text-pretty"><T text={paragraph} /></p>)}
            </div>
        </div>
    );
}
