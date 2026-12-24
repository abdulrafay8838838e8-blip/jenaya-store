import Link from "next/link";
import { CartDrawer } from "@/components/store/cart-drawer";
import { BrandLogo, Header } from "@/components/store/header";
import { Newsletter } from "@/components/store/newsletter";
import { Logo } from "@/components/ui/logo";
import { whatsappLink } from "@/lib/format";
import { getCategories, getSection, getSettings } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function StoreLayout({ children }: { children: React.ReactNode }) {
  const [settings, categories, announcement] = await Promise.all([getSettings(), getCategories(), getSection("announcement")]);
  const group = "space-y-2.5";
  const head = "mb-3 font-display text-xl";
  const link = "inline-block py-0.5 hover:underline underline-offset-4";
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:rounded-full focus:bg-leaf focus:px-5 focus:py-3 focus:text-ivory">
        Skip to content
      </a>
      {announcement?.is_visible && announcement.body && (
        <p className="bg-leaf px-5 py-2 text-center text-[0.95rem] font-medium text-ivory">
          {announcement.primary_href ? (
            <Link href={announcement.primary_href} className="underline-offset-4 hover:underline">
              {announcement.body}
            </Link>
          ) : (
            announcement.body
          )}
        </p>
      )}
      <Header categories={categories.map(({ name, slug }) => ({ name, slug }))} logo={settings.logo_path} name={settings.brand_name} />
      <main id="main" className="flex-1">
        {children}
      </main>
      <footer className="shells-top mt-24 bg-leaf pt-20 pb-8 text-ivory">
        <div className="wrap">
          <div className="grid grid-cols-2 gap-x-8 gap-y-11 lg:grid-cols-[1.5fr_1fr_1fr_1.5fr] [&>div]:col-span-2 lg:[&>div]:col-span-1">
            <div>
              {settings.logo_path ? <BrandLogo logo={settings.logo_path} name={settings.brand_name} className="h-16" /> : <Logo className="h-[4.5rem]" yarn="#F2B8C4" title={settings.brand_name} />}
              <p className="mt-4 max-w-60 text-ivory/85">Crocheted by hand in Pakistan, one stitch at a time.</p>
            </div>
            <nav aria-label="Shop">
              <h2 className={head}>Shop</h2>
              <ul className={group}>
                <li><Link className={link} href="/shop">Everything</Link></li>
                {categories.map((c) => (
                  <li key={c.slug}><Link className={link} href={`/shop?category=${c.slug}`}>{c.name}</Link></li>
                ))}
              </ul>
            </nav>
            <nav aria-label="Help">
              <h2 className={head}>Help</h2>
              <ul className={group}>
                {[["/track", "Track an order"], ["/faq", "Questions"], ["/shipping", "Shipping"], ["/returns", "Returns and exchanges"], ["/privacy", "Privacy"], ["/terms", "Terms"], ["/about", "About Jenaya"]].map(([href, label]) => (
                  <li key={href}><Link className={link} href={href}>{label}</Link></li>
                ))}
              </ul>
            </nav>
            <div>
              <h2 className={head}>Say hello</h2>
              <ul className={`${group} mb-7`}>
                <li><Link className={link} href="/contact">Send us a message</Link></li>
                {settings.instagram_url && <li><a className={link} href={settings.instagram_url} target="_blank" rel="noreferrer">Instagram</a></li>}
                {settings.whatsapp_number && <li><a className={link} href={whatsappLink(settings.whatsapp_number)} target="_blank" rel="noreferrer">WhatsApp {settings.whatsapp_number}</a></li>}
                {settings.contact_email && <li><a className={link} href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></li>}
                {settings.business_address && <li className="whitespace-pre-line text-ivory/85">{settings.business_address}</li>}
              </ul>
              <Newsletter dark />
            </div>
          </div>
          <p className="mt-14 border-t border-ivory/20 pt-6 text-[0.95rem] text-ivory/80">
            © {new Date().getFullYear()} {settings.brand_name}. All rights reserved.
          </p>
        </div>
      </footer>
      <CartDrawer symbol={settings.currency_symbol} />
    </div>
  );
}
