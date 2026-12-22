import type { Metadata } from "next";
import { Inter, Syne, Be_Vietnam_Pro } from "next/font/google";
import "./globals.css";
import { MarketProvider } from "@/components/Market";
import { SmoothScroll } from "@/components/SmoothScroll";
import { absoluteUrl, routes, siteConfig, socialProfileUrls } from "@/lib/site";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const syne = Syne({
  subsets: ["latin"],
  variable: "--font-syne",
  display: "swap",
});

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["300", "400", "500", "600", "700", "800"],
  variable: "--font-be-vietnam",
  display: "swap",
});

export const metadata: Metadata = {
  title: "INNOIR Streetwear | Local Streetwear Brand in Da Nang",
  description: siteConfig.description,
  keywords: ["streetwear Da Nang", 'innoir', 'innoir streetwear', "local brand Da Nang", "INNOIR", "Vietnam streetwear", "fashion Da Nang", "authentic streetwear", "D13 An Thuong 34", "An Thuong 34 Da Nang", "thời trang đường phố Đà Nẵng"],
  metadataBase: new URL(siteConfig.url),
  alternates: {
    canonical: routes.home,
  },
  openGraph: {
    title: "INNOIR Streetwear | Local Streetwear Brand in Da Nang",
    description: "INNOIR: Authentic Streetwear from Da Nang. Est. 2025. Redefining local fashion with bold designs and premium quality.",
    url: routes.home,
    siteName: siteConfig.name,
    locale: "vi_VN",
    type: "website",
    images: [
      {
        url: siteConfig.ogImage,
        width: 3000,
        height: 3000,
        alt: "INNOIR logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "INNOIR Streetwear | Da Nang",
    description: siteConfig.shortDescription,
    images: [siteConfig.ogImage],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  verification: {
    google: "7Dst752UO_GA311XRhraa17098so3QIDmc6TX3LIcWs",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "LocalBusiness",
  "name": siteConfig.legalName,
  "image": absoluteUrl(siteConfig.ogImage),
  "description": siteConfig.shortDescription,
  "address": {
    "@type": "PostalAddress",
    "streetAddress": siteConfig.address.street,
    "addressLocality": siteConfig.address.locality,
    "addressCountry": siteConfig.address.country
  },
  "geo": {
    "@type": "GeoCoordinates",
    "latitude": siteConfig.geo.latitude,
    "longitude": siteConfig.geo.longitude
  },
  "url": siteConfig.url,
  "telephone": siteConfig.phone,
  "priceRange": "$$",
  "founder": [
    {
      "@type": "Person",
      "name": "Phu Nguyen"
    },
    {
      "@type": "Person",
      "name": "Luc Doan"
    },
    {
      "@type": "Person",
      "name": "Tai Nguyen"
    }
  ],
  "openingHoursSpecification": [
    {
      "@type": "OpeningHoursSpecification",
      "dayOfWeek": [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday"
      ],
      "opens": siteConfig.hours.opens,
      "closes": siteConfig.hours.closes
    }
  ],
  "department": [
    {
      "@type": "ClothingStore",
      "name": siteConfig.stores[1].name,
      "hasMap": siteConfig.stores[1].mapUrl,
      "telephone": siteConfig.stores[1].phones,
      "address": {
        "@type": "PostalAddress",
        "streetAddress": siteConfig.stores[1].lines[0],
        "addressLocality": siteConfig.stores[1].lines[1],
        "addressCountry": siteConfig.address.country
      }
    }
  ],
  "sameAs": socialProfileUrls
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${inter.variable} ${syne.variable} ${beVietnamPro.variable}`}>
      <body className="bg-background text-foreground antialiased selection:bg-white selection:text-black">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <MarketProvider>
          <SmoothScroll>{children}</SmoothScroll>
        </MarketProvider>
      </body>
    </html>
  );
}
