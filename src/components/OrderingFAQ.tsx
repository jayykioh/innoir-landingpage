"use client";

import { useMarket } from "@/components/Market";
import { Accordion } from "@/components/ui/accordion";

const FAQS = [
    {
        title: "Đặt hàng như thế nào?",
        content: "Bạn mở trang sản phẩm, chọn size rồi bấm đặt qua Instagram hoặc Facebook. Shop xác nhận đơn với bạn qua tin nhắn.",
    },
    {
        title: "Chọn size sao cho vừa?",
        content: "Áo INNOIR có form rộng. Nếu chưa chắc, bạn nhắn chiều cao và cân nặng để shop tư vấn.",
    },
    {
        title: "Shop có giao hàng không?",
        content: "Shop ưu tiên giao trong Đà Nẵng. Giao toàn quốc tùy từng đợt hàng, bạn nhắn shop để hỏi trước.",
    },
    {
        title: "Shop ở đâu?",
        content: "D13 An Thượng 34, Đà Nẵng. Bạn có thể ghé xem và mua trực tiếp.",
    },
    {
        title: "Khi nào có hàng mới?",
        content: "INNOIR ra hàng theo từng đợt số lượng ít. Thông tin được đăng trên các kênh của shop.",
    },
];

export default function OrderingFAQ() {
    const { t } = useMarket();
    return (
        <section className="border-grid-b px-4 py-16 md:px-6 md:py-24" id="faq">
            <div className="container mx-auto grid gap-8 md:grid-cols-[1fr_2fr] md:gap-16">
                <h2 className="text-4xl text-white md:text-6xl">FAQ</h2>
                <div>
                    <Accordion items={FAQS.map(({ title, content }) => ({ title: t(title), content: t(content) }))} />
                </div>
            </div>
        </section>
    );
}
