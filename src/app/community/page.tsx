import { Metadata } from "next";
import CommunityHero from "@/components/community/CommunityHero";
import MemoryWall from "@/components/community/MemoryWall";
import WorldMap from "@/components/community/WorldMap";
import YourTurn from "@/components/community/YourTurn";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { routes, siteConfig } from "@/lib/site";

export const metadata: Metadata = {
    title: "Community | INNOIR Streetwear",
    description: "Explore the INNOIR Streetwear community. Authentic vibes from Da Nang. Join the movement and be part of our local streetwear culture.",
    alternates: {
        canonical: routes.community,
    },
    openGraph: {
        title: "Community | INNOIR Streetwear",
        description: "Explore the INNOIR Streetwear community. Authentic vibes from Da Nang. Join the movement and be part of our local streetwear culture.",
        url: routes.community,
        siteName: siteConfig.name,
        images: [siteConfig.ogImage],
    },
    twitter: {
        card: "summary_large_image",
        title: "Community | INNOIR Streetwear",
        description: "Explore the INNOIR Streetwear community from Da Nang.",
        images: [siteConfig.ogImage],
    },
};

// One small tile, repeated: far cheaper to scroll than a full-screen SVG filter.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter><rect width="200" height="200" filter="url(#n)"/></svg>')}")`;

export default function CommunityPage() {
    return (
        <main id="people" className="min-h-screen bg-background text-white selection:bg-white selection:text-black">
            <Header />
            <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 opacity-[0.06]" style={{ backgroundImage: GRAIN }} />
            <CommunityHero />
            <WorldMap />
            <MemoryWall />
            <YourTurn />
            <Footer />
        </main>
    );
}
