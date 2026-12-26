"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { routes } from "@/lib/site";

const Catalogue = dynamic(() => import("./Catalogue"), { ssr: false });

export default function CatalogueLauncher({ children }: { children: ReactNode }) {
    const router = useRouter();

    return (
        <section className="mx-auto grid max-w-[1680px] items-center gap-28 px-5 pt-28 pb-16 md:px-10 lg:grid-cols-[1fr_2fr] lg:gap-[3vw]">
            {children}
            <div className="@container min-w-0">
                <div className="relative aspect-[4/5] @min-[520px]:aspect-[4/3]">
                    <Catalogue onContinue={pick => router.push(pick ? `${routes.serviceCustomize}?pet=${encodeURIComponent(pick.id)}&side=${pick.side}` : routes.serviceCustomize)} />
                </div>
            </div>
        </section>
    );
}
