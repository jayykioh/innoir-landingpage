"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Instagram, Menu, X } from "lucide-react";
import { useState, useEffect, useSyncExternalStore } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { routes, siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

const LEFT_LINKS = [
    { href: routes.shop, label: "SHOP" },
    { href: routes.identity, label: "IDENTITY" },
];

const RIGHT_LINKS = [
    { href: "/#community", label: "COMMUNITY" },
    { href: "/#location", label: "STORE" },
    { href: "/#contact", label: "CONTACT" },
];

const HEADER_HEIGHT = 72;

function subscribeToScroll(onChange: () => void) {
    window.addEventListener("scroll", onChange, { passive: true });
    window.addEventListener("resize", onChange);
    return () => {
        window.removeEventListener("scroll", onChange);
        window.removeEventListener("resize", onChange);
    };
}

function NavLink({ href, label }: { href: string; label: string }) {
    return (
        <Link href={href} className="py-2 text-sm font-medium tracking-wide transition-opacity hover:opacity-70 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
            {label}
        </Link>
    );
}

export default function Header() {
    // Only the home page has a full-screen hero.
    const isHome = usePathname() === routes.home;
    const isPastHero = useSyncExternalStore(
        subscribeToScroll,
        () => window.scrollY > (isHome ? window.innerHeight - HEADER_HEIGHT : 8),
        () => false,
    );
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    // Lock body scroll when menu is open
    useEffect(() => {
        if (isMenuOpen) {
            document.body.style.overflow = "hidden";
        } else {
            document.body.style.overflow = "";
        }
    }, [isMenuOpen]);

    const toggleMenu = () => setIsMenuOpen(!isMenuOpen);

    return (
        <>
            <header
                className={cn(
                    "fixed top-0 left-0 z-50 w-full border-b px-4 py-4 text-white transition-[background-color,border-color] duration-300 md:px-6 md:py-5",
                    // A blend mode would cancel the dark background out, so it only applies over the hero.
                    isPastHero ? "border-white/10 bg-background/80 backdrop-blur-md" : "border-transparent mix-blend-difference",
                )}
            >
                <div className="grid grid-cols-[1fr_auto_1fr] items-center">
                    <nav aria-label="Menu chính" className="hidden items-center gap-6 md:flex lg:gap-8">
                        {LEFT_LINKS.map(link => <NavLink key={link.href} {...link} />)}
                    </nav>

                    <button
                        type="button"
                        className="-m-2.5 justify-self-start p-2.5 md:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                        onClick={toggleMenu}
                        aria-label={isMenuOpen ? "Đóng menu" : "Mở menu"}
                        aria-expanded={isMenuOpen}
                    >
                        {isMenuOpen ? <X size={24} /> : <Menu size={24} />}
                    </button>

                    <Link
                        href="/"
                        onClick={() => {
                            setIsMenuOpen(false);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                        className="font-display text-xl font-bold tracking-tighter uppercase sm:text-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                        INNOIR
                    </Link>

                    <nav aria-label="Menu phụ" className="hidden items-center justify-end gap-6 md:flex lg:gap-8">
                        {RIGHT_LINKS.map(link => <NavLink key={link.href} {...link} />)}
                    </nav>

                    <a
                        href={siteConfig.social.instagram.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Instagram INNOIR"
                        className="-m-2.5 justify-self-end p-2.5 md:hidden focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
                    >
                        <Instagram size={22} aria-hidden="true" />
                    </a>
                </div>
            </header>

            {/* Mobile Nav Overlay */}
            <AnimatePresence>
                {isMenuOpen && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.3 }}
                        className="fixed inset-0 z-40 bg-black text-white flex flex-col items-center justify-center pointer-events-auto md:hidden"
                    >
                        <nav className="flex flex-col items-center gap-8">
                            {[...LEFT_LINKS, ...RIGHT_LINKS].map((link, i) => (
                                <motion.div
                                    key={link.href}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 + i * 0.1, duration: 0.4 }}
                                >
                                    <Link
                                        href={link.href}
                                        className="text-4xl font-display font-bold uppercase tracking-tighter"
                                        onClick={toggleMenu}
                                    >
                                        {link.label}
                                    </Link>
                                </motion.div>
                            ))}
                        </nav>

                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.6 }}
                            className="absolute bottom-10 text-xs font-mono text-gray-400 uppercase tracking-widest"
                        >
                            Da Nang • Est. 2025
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </>
    );
}
