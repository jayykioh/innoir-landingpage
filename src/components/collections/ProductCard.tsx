import Image from "next/image";
import Link from "next/link";
import { PRODUCT_STATUS_LABEL, type CollectionProduct } from "@/data/collections";
import { outfits } from "@/data/outfits";
import { Price, T } from "@/components/Market";

type ProductCardProps = {
    product: CollectionProduct;
    priority?: boolean;
};

export default function ProductCard({ product, priority = false }: ProductCardProps) {
    const photo = outfits.find(outfit => outfit.topSlug === product.slug)?.topImage;
    const dark = product.tags.includes("white");
    const swatchColor = dark
        ? "bg-white"
        : product.tags.includes("brown")
            ? "bg-[#4b3126]"
            : "bg-[#111]";
    // images[1] is the back cut-out; hover/focus swaps to it.
    const back = photo ? product.images[1] : undefined;

    return (
        <Link
            href={`/collections/${product.collectionSlug}/${product.slug}`}
            className="group/card block min-w-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
        >
            <div className={`relative aspect-square overflow-hidden ${dark ? "bg-radial from-[#414141] to-[#191919] text-white" : "bg-radial from-[#faf9f6] to-[#dbdad6] text-black"}`}>
                <div className={`absolute ${photo ? "inset-[10%] drop-shadow-[0_12px_10px_rgba(0,0,0,0.18)]" : "inset-0"}`}>
                    <Image
                        src={photo ?? product.images[0]}
                        alt=""
                        fill
                        sizes="(min-width: 1024px) 20vw, (min-width: 768px) 33vw, 50vw"
                        priority={priority}
                        className={`object-contain motion-safe:transition-[opacity,transform] motion-safe:duration-700 motion-safe:ease-out motion-safe:group-hover/card:scale-110 motion-safe:group-focus-visible/card:scale-110 ${back ? "group-hover/card:opacity-0 group-focus-visible/card:opacity-0" : ""}`}
                    />
                    {back && (
                        <Image
                            src={back}
                            alt=""
                            fill
                            sizes="(min-width: 1024px) 20vw, (min-width: 768px) 33vw, 50vw"
                            className="object-contain opacity-0 motion-safe:transition-[opacity,transform] motion-safe:duration-700 motion-safe:ease-out group-hover/card:opacity-100 group-focus-visible/card:opacity-100 motion-safe:group-hover/card:scale-110 motion-safe:group-focus-visible/card:scale-110"
                        />
                    )}
                </div>
                {product.status !== "available" && <span className="absolute left-2 top-2 bg-black px-2 py-1 text-[10px] font-medium uppercase tracking-wide text-white md:text-xs">
                    <T text={PRODUCT_STATUS_LABEL[product.status]} />
                </span>}
            </div>
            <h3 className="mt-4 truncate font-sans! text-sm font-normal tracking-tight text-white md:text-base">
                {product.name}
            </h3>
            <p className="mt-1.5 text-sm font-medium text-white md:text-base"><Price value={product.priceVnd} /></p>
            <span
                aria-hidden="true"
                className={`mt-2.5 block size-5 rounded-full border-2 border-black ring-1 ring-white/40 ${swatchColor}`}
            />
        </Link>
    );
}
