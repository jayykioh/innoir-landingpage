import type { Metadata } from "next";
import Link from "next/link";
import { Price, T } from "@/components/Market";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CatalogueLauncher from "@/components/service/catalogue/CatalogueLauncher";
import { policy, pricing } from "@/data/printing";
import { routes, siteConfig } from "@/lib/site";

const title = "Dịch vụ in áo theo yêu cầu | INNOIR Streetwear";
const description = "INNOIR in áo theo thiết kế của bạn tại Đà Nẵng. Chọn hình in, xem áo 3D và lưu PNG để gửi cho INNOIR.";

export const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: routes.service },
    openGraph: { title, description, url: routes.service, siteName: siteConfig.name },
};

const BUTTON = "inline-flex min-h-12 items-center justify-center px-6 text-base font-bold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const TEXT_LINK = "inline-flex min-h-11 items-center text-sm text-white/75 underline underline-offset-4 transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

export default function ServicePage() {
    return (
        <main className="min-h-screen overflow-x-clip bg-black text-white selection:bg-white selection:text-black">
            <Header />
            <CatalogueLauncher>
                <div>
                    <h1 className="font-sans! text-[clamp(2rem,8vw,3.25rem)] font-extrabold! leading-[1.22] tracking-normal! text-balance uppercase lg:text-[clamp(2.25rem,3.1vw,3.5rem)]"><T text="In áo theo thiết kế của bạn" /></h1>
                    <p className="mt-5 max-w-md text-base leading-7 text-white/75">
                        <T text="Chọn hình in hoặc tải ảnh của bạn lên, chỉnh trên áo rồi lưu PNG để gửi cho INNOIR." />
                    </p>
                    <p className="mt-8 text-xl font-bold"><Price value={pricing.custom.min} /> – <Price value={pricing.custom.max} /> / <T text="áo" /></p>
                    <p className="mt-1 max-w-md text-sm leading-6 text-white/65"><T text={policy.leadTime} /></p>
                    <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                        <Link href={routes.serviceCustomize} className={`${BUTTON} bg-white text-black hover:bg-zinc-300`}><T text="Thiết kế áo" /></Link>
                        <a href={siteConfig.social.instagram.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>Instagram</a>
                        <a href={siteConfig.social.whatsapp.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>WhatsApp</a>
                    </div>
                </div>
            </CatalogueLauncher>
            <Footer />
        </main>
    );
}
