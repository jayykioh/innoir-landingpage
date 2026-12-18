"use client";

import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { detectRegion, markets, regions, fallbackRates, type Choice, type Region } from "@/lib/markets";
import { translate } from "@/lib/translations";

const key = "innoir-region";
let preference: Choice | undefined;

function readChoice(): Choice {
    if (preference) return preference;
    try {
        const value = localStorage.getItem(key);
        if (value === "auto" || regions.some(id => id === value)) return value as Choice;
    } catch { /* Storage may be blocked in private browsing. */ }
    return "VN";
}

function subscribe(refresh: () => void) {
    const sync = () => { preference = undefined; refresh(); };
    window.addEventListener("storage", sync);
    window.addEventListener(key, refresh);
    return () => {
        window.removeEventListener("storage", sync);
        window.removeEventListener(key, refresh);
    };
}

export function chooseRegion(value: Choice) {
    preference = value;
    try { localStorage.setItem(key, value); } catch { /* Keep the in-memory selection. */ }
    window.dispatchEvent(new Event(key));
}

const Market = createContext<{ choice: Choice; region: Region; rates: typeof fallbackRates }>({
    choice: "VN", region: "VN", rates: fallbackRates,
});

export function MarketProvider({ children }: { children: ReactNode }) {
    const choice = useSyncExternalStore(subscribe, readChoice, (): Choice => "VN");
    const region = choice === "auto" ? detectRegion() : choice;
    const [rates, setRates] = useState(fallbackRates);
    const foreign = region !== "VN";
    useEffect(() => {
        document.documentElement.lang = markets[region].locale;
    }, [region]);
    useEffect(() => {
        if (!foreign) return;
        const controller = new AbortController();
        fetch("/api/rates", { signal: controller.signal })
            .then(response => response.ok ? response.json() : fallbackRates)
            .then(setRates).catch(() => {});
        return () => controller.abort();
    }, [foreign]);

    return <Market.Provider value={{ choice, region, rates }}>{children}</Market.Provider>;
}

export function useMarket() {
    const { choice, region, rates } = useContext(Market);
    const market = markets[region];
    const t = (text: string) => translate(text, market.locale);
    return { choice, region, market, rates, t };
}

export function T({ text }: { text: string }) {
    return useMarket().t(text);
}

export function Price({ value }: { value: number }) {
    const { market: { locale, currency }, rates, t } = useMarket();
    const amount = value * rates[currency] / rates.VND;
    const price = new Intl.NumberFormat(locale, { style: "currency", currency }).format(amount);
    if (currency === "VND") return price;
    return <span title={t("Giá quy đổi tham khảo")}>≈ {price}</span>;
}
