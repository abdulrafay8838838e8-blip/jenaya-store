"use client";

import { ChevronDown, Menu, Search } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Logo } from "@/components/ui/logo";
import { mediaUrl } from "@/lib/format";
import type { Category } from "@/lib/types";
import { CartButton } from "./cart-drawer";

export function BrandLogo({ logo, name, className }: { logo: string | null; name: string; className: string }) {
  return logo ? <Image src={mediaUrl(logo)} alt={name} width={260} height={96} className={`${className} w-auto object-contain`} /> : <Logo className={className} title={name} />;
}

function SearchForm({ autoFocus }: { autoFocus?: boolean }) {
  return (
    <form action="/shop" role="search" className="relative">
      <input name="q" type="search" required autoFocus={autoFocus} aria-label="Search the shop" placeholder="Search for a bunny, a bag, a strawberry" className="field pr-14" maxLength={80} />
      <button className="absolute top-1/2 right-1.5 grid size-10 -translate-y-1/2 place-items-center rounded-full hover:bg-mist" aria-label="Search">
        <Search aria-hidden className="size-5" />
      </button>
    </form>
  );
}

export function Header({ categories, logo, name }: { categories: Pick<Category, "name" | "slug">[]; logo: string | null; name: string }) {
  const path = usePathname();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [drop, setDrop] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(path);
  if (seen !== path) {
    setSeen(path);
    setMenu(false);
    setSearch(false);
    setDrop(false);
  }
  useEffect(() => {
    if (!drop) return;
    const away = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !dropRef.current?.contains(e.target as Node)) setDrop(false);
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", away);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", away);
    };
  }, [drop]);

  const item = (href: string, label: string) => {
    const here = href === "/" ? path === "/" : path.startsWith(href);
    return (
      <Link href={href} aria-current={here ? "page" : undefined} className="rounded-full px-3.5 py-2 font-medium hover:bg-mist aria-[current=page]:underline aria-[current=page]:decoration-yarn aria-[current=page]:decoration-[3px] aria-[current=page]:underline-offset-8">
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 bg-ivory/95 backdrop-blur-sm">
      <div className="wrap grid h-[4.5rem] grid-cols-[1fr_auto_1fr] items-center gap-2 lg:h-[5.25rem] lg:grid-cols-[auto_1fr_auto]">
        <button type="button" className="-ml-2 grid size-11 place-items-center rounded-full hover:bg-mist lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu">
          <Menu aria-hidden className="size-6" />
        </button>
        <Link href="/" aria-label={`${name}, home`} className="block py-1">
          <BrandLogo logo={logo} name={name} className="h-12 lg:h-[3.6rem]" />
        </Link>
        <nav aria-label="Main" className="hidden items-center justify-center lg:flex">
          {item("/", "Home")}
          {item("/shop", "Shop")}
          <div className="relative" ref={dropRef}>
            <button type="button" aria-expanded={drop} onClick={() => setDrop(!drop)} className="flex items-center gap-1 rounded-full px-3.5 py-2 font-medium hover:bg-mist">
              Collections <ChevronDown aria-hidden className={`size-4 transition-transform ${drop ? "rotate-180" : ""}`} />
            </button>
            {drop && (
              <ul className="pop-in absolute top-full left-0 mt-2 w-60 rounded-3xl bg-paper p-2 shadow-lift ring-1 ring-leaf/10">
                {categories.map((c) => (
                  <li key={c.slug}>
                    <Link href={`/shop?category=${c.slug}`} onClick={() => setDrop(false)} className="block rounded-2xl px-4 py-2.5 hover:bg-mist">
                      {c.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {item("/about", "About")}
          {item("/contact", "Contact")}
        </nav>
        <div className="flex items-center justify-end">
          <button type="button" className="grid size-11 place-items-center rounded-full hover:bg-mist" onClick={() => setSearch(true)} aria-label="Search">
            <Search aria-hidden className="size-[1.35rem]" strokeWidth={1.8} />
          </button>
          <CartButton />
        </div>
      </div>

      <Dialog open={search} onClose={() => setSearch(false)} label="Search">
        <div className="p-7 pt-16 sm:p-10 sm:pt-16">
          <h2 className="mb-4 text-3xl">What are you looking for?</h2>
          <SearchForm autoFocus />
          <ul className="mt-5 flex flex-wrap gap-2">
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/shop?category=${c.slug}`} onClick={() => setSearch(false)} className="btn btn-small btn-soft">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </Dialog>

      <Dialog open={menu} onClose={() => setMenu(false)} label="Menu" side="left">
        <nav aria-label="Menu" className="flex-1 overflow-y-auto px-7 pt-16 pb-10">
          <ul className="space-y-1 font-display text-[1.9rem]">
            {[["/", "Home"], ["/shop", "Shop"], ["/about", "About"], ["/contact", "Contact"], ["/track", "Track an order"]].map(([href, label]) => (
              <li key={href}>
                <Link href={href} onClick={() => setMenu(false)} className="block py-1.5" aria-current={path === href ? "page" : undefined}>
                  {label}
                </Link>
              </li>
            ))}
          </ul>
          <h2 className="mt-8 mb-2 font-sans text-base font-semibold text-moss">Collections</h2>
          <ul>
            {categories.map((c) => (
              <li key={c.slug}>
                <Link href={`/shop?category=${c.slug}`} onClick={() => setMenu(false)} className="block py-2.5 text-lg">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Dialog>
    </header>
  );
}
