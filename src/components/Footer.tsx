"use client";

import { useMarket } from "@/components/Market";
import { Facebook, MessageCircle, AtSign, Instagram } from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";
import { phoneHref, routes, siteConfig } from "@/lib/site";

const COLUMNS = [
    {
        title: "Khám phá",
        links: [
            { href: routes.shop, label: "Mua sắm" },
            { href: "/#shop", label: "Hàng mới" },
            { href: "/collections/apocalypse", label: "Apocalypse" },
            { href: routes.identity, label: "Thương hiệu" },
            { href: routes.community, label: "Cộng đồng" },
        ],
    },
    {
        title: "Hỗ trợ",
        links: [
            { href: "/#faq", label: "Câu hỏi thường gặp" },
            { href: "/#location", label: "Cửa hàng" },
            { href: siteConfig.social.whatsapp.url, label: "WhatsApp" },
            { href: siteConfig.social.instagram.url, label: "Instagram" },
        ],
    },
];

export default function Footer() {
    const text = "INNOIR".split("");

    const { t } = useMarket();
    return (
        <footer className="relative w-full bg-background pt-20 pb-10 px-6 border-grid-t" id="contact">
            <div className="flex flex-col items-center justify-center text-center">
                <div className="text-[12vw] leading-none font-display font-black tracking-tighter uppercase text-white mb-8 flex justify-center cursor-default overflow-hidden">
                    {text.map((char, index) => (
                        <motion.span
                            key={index}
                            initial={{ y: 0 }}
                            animate={{ y: [0, -30, 0] }}
                            transition={{
                                duration: 4,
                                repeat: Infinity,
                                ease: "easeInOut",
                                delay: index * 0.2,
                            }}
                            className="inline-block hover:text-gray-300 transition-colors"
                            whileHover={{ scale: 1.1, rotate: index % 2 === 0 ? 5 : -5, transition: { duration: 0.3 } }}
                        >
                            {char}
                        </motion.span>
                    ))}
                </div>

                <nav aria-label={t("Chân trang")} className="mt-4 grid w-full max-w-5xl gap-10 text-left sm:grid-cols-2 lg:grid-cols-[1fr_1fr_2.5fr]">
                    {COLUMNS.map(column => (
                        <div key={column.title}>
                            <h3 className="mb-3 font-mono text-xs uppercase tracking-widest text-white/50">{t(column.title)}</h3>
                            <ul>
                                {column.links.map(link => (
                                    <li key={link.href}>
                                        <Link
                                            href={link.href}
                                            {...(link.href.startsWith("http") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                                            className="flex min-h-11 items-center text-base text-white/75 transition-colors hover:text-white"
                                        >
                                            {t(link.label)}
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                    <div className="sm:col-span-2 lg:col-span-1">
                        <h3 className="mb-3 font-mono text-xs uppercase tracking-widest text-white/50">{t("Cửa hàng")} {siteConfig.address.locality}</h3>
                        <address className="text-base not-italic leading-relaxed text-white/75">
                            <div className="grid gap-5 sm:grid-cols-2">
                                {siteConfig.stores.map(store => (
                                    <a key={store.id} href={store.mapUrl} target="_blank" rel="noopener noreferrer" className="hover:underline">
                                        <span className="mb-1 block text-sm font-semibold text-white">{store.name}</span>
                                        {store.lines.map(line => <span key={line} className="block">{line}</span>)}
                                    </a>
                                ))}
                            </div>
                            <div className="mt-5 border-t border-white/20 pt-4">
                                <p className="mb-1 text-sm font-semibold text-white">{t("Liên hệ chung cho cả hai cửa hàng")}</p>
                                {siteConfig.phones.map(phone => (
                                    <a key={phone} href={phoneHref(phone)} className="flex min-h-11 w-fit items-center tabular-nums transition-colors hover:text-white">{phone}</a>
                                ))}
                            </div>
                        </address>
                    </div>
                </nav>

                <div className="flex flex-col md:flex-row gap-8 md:gap-16 mt-8">
                    <a
                        href={siteConfig.social.instagram.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xl font-display uppercase hover:text-gray-400 transition-colors"
                    >
                        <Instagram size={24} /> Instagram
                    </a>

                    <a
                        href={siteConfig.social.threads.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xl font-display uppercase hover:text-gray-400 transition-colors"
                    >
                        <AtSign size={24} /> Threads
                    </a>

                    <a
                        href={siteConfig.social.facebook.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xl font-display uppercase hover:text-gray-400 transition-colors"
                    >
                        <Facebook size={24} /> Facebook
                    </a>

                    <a
                        href={siteConfig.social.whatsapp.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-xl font-display uppercase hover:text-gray-400 transition-colors"
                    >
                        <MessageCircle size={24} /> WhatsApp
                    </a>
                </div>

            </div>

            <div className="mt-20 pt-10 border-grid-t flex flex-col md:flex-row items-center justify-between gap-4 font-mono text-xs uppercase text-gray-400">
                <p>© {new Date().getFullYear()} INNOIR Streetwear. All rights reserved.</p>
                <div className="flex gap-6">
                    <span>Da Nang</span>
                    <span>Vietnam</span>
                    <span>Est. 2025</span>
                </div>
            </div>
        </footer>
    );
}
