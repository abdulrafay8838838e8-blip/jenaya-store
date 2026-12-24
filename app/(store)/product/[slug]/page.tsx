import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBox } from "@/components/store/buy-box";
import { Gallery } from "@/components/store/gallery";
import { ProductCard } from "@/components/store/product-card";
import { Prose } from "@/components/store/prose";
import { getProduct, getRelated, getSettings } from "@/lib/data";
import { siteUrl } from "@/lib/env";
import { mediaUrl, money } from "@/lib/format";

type Props = { params: Promise<{ slug: string }> };
const absolute = (path: string) => new URL(mediaUrl(path), siteUrl).href;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await getProduct((await params).slug);
  if (!p) return { title: "Not found" };
  const description = p.short_description || p.description.slice(0, 160);
  const image = p.product_images.find((i) => !i.is_cutout) ?? p.product_images[0];
  return { title: p.name, description, alternates: { canonical: `/product/${p.slug}` }, openGraph: { title: p.name, description, images: image ? [absolute(image.storage_path)] : undefined } };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const [settings, related] = await Promise.all([getSettings(), getRelated(product.id, product.category_id)]);
  const priced = !!product.effective_price_paisa;
  const ld = priced && {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    description: product.short_description || product.description,
    image: product.product_images.map((i) => absolute(i.storage_path)),
    sku: product.sku ?? undefined,
    brand: { "@type": "Brand", name: settings.brand_name },
    offers: {
      "@type": "Offer",
      url: `${siteUrl}/product/${product.slug}`,
      priceCurrency: settings.currency_code,
      price: (product.effective_price_paisa! / 100).toFixed(2),
      availability: `https://schema.org/${product.is_available ? "InStock" : "OutOfStock"}`,
    },
  };
  return (
    <div className="wrap pt-5 lg:pt-8">
      {ld && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />}
      <nav aria-label="Breadcrumb" className="mb-5 text-[0.95rem] text-moss">
        <ol className="flex flex-wrap gap-x-2">
          <li><Link href="/shop" className="hover:underline">Shop</Link></li>
          {product.categories && (
            <li className="before:mr-2 before:content-['/']"><Link href={`/shop?category=${product.categories.slug}`} className="hover:underline">{product.categories.name}</Link></li>
          )}
          <li className="before:mr-2 before:content-['/']" aria-current="page">{product.name}</li>
        </ol>
      </nav>
      <div className="grid gap-x-16 gap-y-8 lg:grid-cols-2">
        <Gallery images={product.product_images} name={product.name} seed={product.slug} />
        <div className="lg:py-4">
          <h1 className="text-[clamp(2.2rem,4.4vw,3.5rem)]">{product.name}</h1>
          {product.short_description && <p className="mt-3 mb-6 text-lg text-moss">{product.short_description}</p>}
          <BuyBox product={product} settings={settings} />
          <dl className="mt-9 space-y-5 border-t border-leaf/15 pt-7">
            {product.description && (
              <div>
                <dt className="mb-1 font-semibold">About this piece</dt>
                <dd><Prose text={product.description} /></dd>
              </div>
            )}
            {product.production_time && (
              <div>
                <dt className="mb-1 font-semibold">Time to make</dt>
                <dd>{product.production_time}</dd>
              </div>
            )}
            <div>
              <dt className="mb-1 font-semibold">Delivery</dt>
              <dd>
                {priced && settings.shipping_paisa > 0 && <>Delivery is {money(settings.shipping_paisa, settings.currency_symbol)}{settings.free_shipping_threshold_paisa ? `, and free on orders of ${money(settings.free_shipping_threshold_paisa, settings.currency_symbol)} or more` : ""}. </>}
                See our <Link href="/shipping" className="link">shipping</Link> and <Link href="/returns" className="link">returns</Link> pages.
              </dd>
            </div>
          </dl>
        </div>
      </div>
      {related.length > 0 && (
        <section className="pt-24">
          <h2>You might like these too</h2>
          <div className="mt-8 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 lg:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} settings={settings} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
