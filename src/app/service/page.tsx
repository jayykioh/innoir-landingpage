import { existsSync } from "node:fs";
import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { Price, T } from "@/components/Market";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { CatalogueCover, CatalogueProvider, CatalogueSection } from "@/components/service/catalogue/CatalogueLauncher";
import { policy, pricing } from "@/data/printing";
import { routes, siteConfig } from "@/lib/site";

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
    const video = existsSync("public/service/printing.mp4");
    const photo = existsSync("public/service/printing.jpg");

    return (
        <main className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
            <Header />
            <CatalogueProvider>
            <section className="mx-auto grid max-w-[1680px] gap-16 px-5 pt-32 pb-24 md:px-10 md:pt-40 lg:grid-cols-2 lg:gap-[6vw]">
                <div>
                    <p className="font-mono text-xs leading-6 uppercase tracking-[0.2em] text-white/65"><T text="Dịch vụ in theo yêu cầu" /></p>
                    <h1 className="mt-6 font-sans! text-[clamp(2rem,8vw,4.5rem)] font-extrabold! leading-[1.22] tracking-normal! text-balance uppercase lg:text-[clamp(2.75rem,4.5vw,5rem)]"><T text="In áo theo thiết kế của bạn" /></h1>
                    <p className="mt-8 max-w-2xl text-lg leading-8 text-white/75">
                        <T text="Tải thiết kế lên hoặc chọn mẫu pet có sẵn, xem trước vị trí in trên áo rồi nhắn yêu cầu cho shop qua Instagram hay WhatsApp." />
                    </p>
                    <dl className="mt-10 grid max-w-2xl gap-x-8 gap-y-1 border-y border-white/15 py-7 text-base leading-7 sm:grid-cols-[auto_1fr] sm:gap-y-5 [&>dd+dt]:max-sm:mt-4">
                        <dt className="text-white/65"><T text="In theo thiết kế của bạn" /></dt>
                        <dd><Price value={pricing.custom.min} /> – <Price value={pricing.custom.max} /> / <T text="áo" /></dd>
                        <dt className="text-white/65"><T text="Mẫu pet có sẵn" /></dt>
                        <dd>{pricing.pet ? <><Price value={pricing.pet.min} /> – <Price value={pricing.pet.max} /> / <T text="áo" /></> : <T text="Liên hệ báo giá" />}</dd>
                        <dt className="text-white/65"><T text="Thời gian" /></dt>
                        <dd><T text={policy.leadTime} /><span className="mt-2 block"><T text={policy.rush} /></span></dd>
                    </dl>
                    <div className="mt-10 flex flex-wrap gap-3">
                        <Link href={routes.serviceCustomize} className={`${BUTTON} bg-white text-black hover:bg-zinc-300`}><T text="Thiết kế áo" /></Link>
                        <a href={siteConfig.social.instagram.url} target="_blank" rel="noreferrer" className={`${BUTTON} border border-white/30 hover:border-white hover:bg-white hover:text-black`}>Instagram</a>
                        <a href={siteConfig.social.whatsapp.url} target="_blank" rel="noreferrer" className={`${BUTTON} border border-white/30 hover:border-white hover:bg-white hover:text-black`}>WhatsApp</a>
                    </div>
                </div>
                <div className="min-w-0">
                    <CatalogueCover />
                </div>
            </section>
            <CatalogueSection />
            <section className="border-t border-white/15">
                <div className={`mx-auto grid max-w-[1680px] gap-12 px-5 py-20 md:px-10 md:py-28 lg:gap-[6vw] ${video || photo ? "lg:grid-cols-2" : ""}`}>
                    {(video || photo) && (
                        <div className="relative aspect-video overflow-hidden border border-white/15 bg-zinc-950">
                            {video ? (
                                <video
                                    controls
                                    playsInline
                                    preload="metadata"
                                    poster={photo ? "/service/printing.jpg" : undefined}
                                    src="/service/printing.mp4"
                                    aria-label="In PET tại INNOIR"
                                    className="size-full object-contain"
                                />
                            ) : photo && (
                                <Image src="/service/printing.jpg" alt="In PET tại INNOIR" fill sizes="(min-width: 1024px) 45vw, 100vw" className="object-contain" />
                            )}
                        </div>
                    )}
                    <div>
                        <h2 className="font-sans! text-2xl leading-snug font-bold tracking-normal! normal-case! md:text-3xl">
                            <T text="“Năm phút nữa tới.”" />
                        </h2>
                        <div className="mt-5 max-w-prose space-y-5 text-base leading-8 text-pretty text-white/75 md:text-lg">
                            <p><T text="Hội bạn nào cũng có một đứa nhắn câu đó lúc còn chưa ra khỏi nhà. Thử in nguyên dòng tin nhắn ấy lên lưng áo, mặc đi gặp cả nhóm xem ai cười đầu tiên." /></p>
                            <p><T text="Ở INNOIR, tụi mình có máy in PET riêng. Bạn gửi thiết kế, chọn kích thước và vị trí in. Tụi mình in mẫu lên màng PET, canh cho ngay ngắn rồi ép nhiệt lên áo. Lần này nhớ tới đúng giờ nha." /></p>
                        </div>
                    </div>
                </div>
            </section>
            </CatalogueProvider>
            <Footer />
        </main>
    );
}
