import type { Metadata } from "next";
import Header from "@/components/Header";
import PrintingCustomizer from "@/components/service/customizer/PrintingCustomizer";
import { routes, siteConfig } from "@/lib/site";

const title = "Thiết kế áo in theo yêu cầu | INNOIR Streetwear";
const description = "Chọn áo, tải thiết kế hoặc chọn mẫu pet, xem trước vị trí in và lưu ảnh PNG để gửi cho INNOIR tại Đà Nẵng.";

export const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: routes.serviceCustomize },
    openGraph: { title, description, url: routes.serviceCustomize, siteName: siteConfig.name },
};

export default function CustomizePage() {
    return (
        <main className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
            <Header />
            <div className="pt-24"><PrintingCustomizer /></div>
        </main>
    );
}
