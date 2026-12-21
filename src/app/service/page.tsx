import type { Metadata } from "next";
import Link from "next/link";
import { Price, T } from "@/components/Market";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { policy, pricing } from "@/data/printing";
import { routes, siteConfig } from "@/lib/site";

// Minimal service entry point. Phase 1 content (gallery, process, FAQ) is not in this repo yet.
const title = "Dịch vụ in áo theo yêu cầu | INNOIR Streetwear";
const description = "INNOIR in áo theo thiết kế của bạn tại Đà Nẵng. Tự thiết kế hoặc chọn mẫu pet có sẵn, rồi nhắn shop qua Instagram hay WhatsApp.";

export const metadata: Metadata = {
    title,
    description,
    alternates: { canonical: routes.service },
    openGraph: { title, description, url: routes.service, siteName: siteConfig.name },
};

const BUTTON = "inline-flex min-h-12 items-center justify-center px-6 text-base font-bold uppercase tracking-wide transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";

export default function ServicePage() {
    return (
        <main className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
            <Header />
            <section className="mx-auto max-w-[1800px] px-4 pt-32 pb-24 md:px-6 md:pt-44">
                <p className="font-mono text-xs uppercase tracking-[0.3em] text-white/45"><T text="Dịch vụ in theo yêu cầu" /></p>
                <h1 className="mt-3 max-w-5xl font-display text-5xl font-black uppercase leading-none md:text-8xl"><T text="In áo theo thiết kế của bạn" /></h1>
                <p className="mt-8 max-w-2xl text-lg leading-8 text-white/75">
                    <T text="Tải thiết kế lên hoặc chọn mẫu pet có sẵn, xem trước vị trí in trên áo rồi nhắn yêu cầu cho shop qua Instagram hay WhatsApp." />
                </p>
                <dl className="mt-10 grid max-w-2xl gap-x-8 gap-y-3 border-y border-white/15 py-6 text-base sm:grid-cols-[auto_1fr]">
                    <dt className="text-white/55"><T text="In theo thiết kế của bạn" /></dt>
                    <dd><Price value={pricing.custom.min} /> – <Price value={pricing.custom.max} /> / <T text="áo" /></dd>
                    <dt className="text-white/55"><T text="Mẫu pet có sẵn" /></dt>
                    <dd>{pricing.pet ? <><Price value={pricing.pet.min} /> – <Price value={pricing.pet.max} /> / <T text="áo" /></> : <T text="Liên hệ báo giá" />}</dd>
                    <dt className="text-white/55"><T text="Thời gian" /></dt>
                    <dd><T text={policy.leadTime} /> <T text={policy.rush} /></dd>
                </dl>
                <div className="mt-10 flex flex-wrap gap-3">
                    <Link href={routes.serviceCustomize} className={`${BUTTON} bg-white text-black hover:bg-zinc-300`}><T text="Thiết kế áo" /></Link>
                    <a href={siteConfig.social.instagram.url} target="_blank" rel="noreferrer" className={`${BUTTON} border border-white/30 hover:border-white hover:bg-white hover:text-black`}>Instagram</a>
                    <a href={siteConfig.social.whatsapp.url} target="_blank" rel="noreferrer" className={`${BUTTON} border border-white/30 hover:border-white hover:bg-white hover:text-black`}>WhatsApp</a>
                </div>
            </section>
            <Footer />
        </main>
    );
}
