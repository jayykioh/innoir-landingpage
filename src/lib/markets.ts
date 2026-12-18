export const markets = {
    EU: { locale: "en-IE", currency: "EUR", language: "English", country: "Europe" },
    US: { locale: "en-US", currency: "USD", language: "English", country: "United States" },
    VN: { locale: "vi-VN", currency: "VND", language: "Tiếng Việt", country: "Việt Nam" },
    AU: { locale: "en-AU", currency: "AUD", language: "English", country: "Australia" },
    TH: { locale: "th-TH", currency: "THB", language: "ไทย", country: "ประเทศไทย" },
    KR: { locale: "ko-KR", currency: "KRW", language: "한국어", country: "대한민국" },
    JP: { locale: "ja-JP", currency: "JPY", language: "日本語", country: "日本" },
    DE: { locale: "de-DE", currency: "EUR", language: "Deutsch", country: "Deutschland" },
} as const;
export type Region = keyof typeof markets;
export type Choice = Region | "auto";
export const regions = Object.keys(markets) as Region[];

// Units per USD, ExchangeRate-API snapshot 2026-12-17, used when offline.
export const fallbackRates = {
    USD: 1, VND: 26034.175748, EUR: 0.935267, AUD: 1.564214,
    THB: 33.993527, KRW: 1353.948196, JPY: 162.110275,
};

export function detectRegion(): Region {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const known: Record<string, Region> = {
        "Asia/Saigon": "VN", "Asia/Ho_Chi_Minh": "VN", "Asia/Bangkok": "TH",
        "Asia/Tokyo": "JP", "Asia/Seoul": "KR", "Europe/Berlin": "DE",
    };
    if (known[zone]) return known[zone];
    if (zone.startsWith("Europe/")) return "EU";
    if (zone.startsWith("Australia/")) return "AU";
    if (/^America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Anchorage|Detroit|Indiana|Boise|Adak)/.test(zone) || zone === "Pacific/Honolulu") return "US";
    const country = new Intl.Locale(navigator.language).maximize().region;
    return regions.find(id => id === country) ?? "US";
}
