import { existsSync } from "node:fs";
import Image from "next/image";
import type { Metadata } from "next";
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
    const video = existsSync("public/service/printing.mp4");
    const photo = existsSync("public/service/printing.jpg");

    return (
        <main className="min-h-screen bg-black text-white selection:bg-white selection:text-black">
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
                        <a href="#studio" className={`${BUTTON} bg-white text-black hover:bg-zinc-300`}><T text="Thiết kế áo" /></a>
                        <a href={siteConfig.social.instagram.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>Instagram</a>
                        <a href={siteConfig.social.whatsapp.url} target="_blank" rel="noreferrer" className={TEXT_LINK}>WhatsApp</a>
                    </div>
                </div>
            </CatalogueLauncher>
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
            <Footer />
        </main>
    );
}
