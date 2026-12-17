import Header from "@/components/Header";
import Hero from "@/components/Hero";
import Marquee from "@/components/Marquee";
import WallLight from "@/components/WallLight";
import Storefront from "@/components/Storefront";
import About from "@/components/About";
import Community from "@/components/Community";
import Location from "@/components/Location";
import OrderingFAQ from "@/components/OrderingFAQ";
import Footer from "@/components/Footer";

export default function Home() {
    return (
        <main className="min-h-screen bg-background">
            <Header />
            <Hero />
            <Marquee />
            <WallLight />
            <Storefront />
            <About />
            <Community />
            <Location />
            <OrderingFAQ />
            <Footer />
        </main>
    );
}
