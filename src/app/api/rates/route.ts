import { fallbackRates } from "@/lib/markets";

export async function GET() {
    try {
        const response = await fetch("https://open.er-api.com/v6/latest/USD", {
            next: { revalidate: 86400 },
            signal: AbortSignal.timeout(4500),
        });
        if (response.ok) {
            const { rates, base_code } = await response.json();
            const keys = Object.keys(fallbackRates);
            if (base_code === "USD" && keys.every(key => Number.isFinite(rates?.[key]) && rates[key] > 0)) {
                return Response.json(Object.fromEntries(keys.map(key => [key, rates[key]])), {
                    headers: { "Cache-Control": "public, max-age=3600" },
                });
            }
        }
    } catch {
        // The storefront retains the last bundled reference prices.
    }
    return Response.json(fallbackRates);
}
