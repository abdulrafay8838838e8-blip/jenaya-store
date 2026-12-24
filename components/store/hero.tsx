import Image from "next/image";
import Link from "next/link";
import { mediaUrl } from "@/lib/format";
import type { Section } from "@/lib/types";
import { Doodle } from "./doodles";

/** Real Jenaya pieces, laid out on the picnic cloth from their own photographs. Positions are % of the cloth. */
const pieces = [
  { src: "star", slug: "star-bag", alt: "Star bag", x: 2, y: 4, w: 39, r: -10 },
  { src: "blue", slug: "granny-stitch-shoulder-bag", alt: "Granny stitch shoulder bag", x: 64, y: 1, w: 31, r: 8 },
  { src: "bunny", slug: "bunny-plushie", alt: "Bunny plushie", x: 2, y: 49, w: 35, r: -6 },
  { src: "penguin", slug: "baby-penguin-plushie", alt: "Baby penguin plushie", x: 29, y: 24, w: 41, r: 3 },
  { src: "shoes", slug: "bear-shoes", alt: "Bear baby shoes", x: 58, y: 70, w: 38, r: -4 },
  { src: "strawberry", slug: "strawberry-dream-charm", alt: "Strawberry charm", x: 77, y: 41, w: 15, r: 10 },
  { src: "cat-pink", slug: "cat-keychains", alt: "Pink cat keychain", x: 40, y: 78, w: 14, r: -9 },
];

/** Where the owner's own hero photographs are laid down, when they upload some. */
const prints: React.CSSProperties[] = [
  { left: "4%", top: "12%", width: "48%", rotate: "-4deg" },
  { right: "3%", top: "5%", width: "42%", rotate: "4deg" },
  { right: "12%", bottom: "4%", width: "40%", rotate: "-2deg" },
];

export function Hero({ section, live }: { section: Section; live: Set<string> }) {
  const photos = section.images.slice(0, 3);
  return (
    <section className="relative overflow-hidden pb-6 lg:pt-5 lg:pb-14">
      <div className="mx-auto grid max-w-[1500px] items-center gap-y-9 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-x-6">
        <div className="px-5 pt-8 sm:px-8 lg:pt-4 lg:pl-[max(2rem,calc((100vw-1240px)/2+2rem))] 2xl:pl-24">
          <h1>{section.heading}</h1>
          <p className="mt-5 max-w-[27rem] text-lg text-moss sm:text-xl">{section.body}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            {section.primary_label && (
              <Link href={section.primary_href || "/shop"} className="btn btn-main">
                {section.primary_label}
              </Link>
            )}
            {section.secondary_label && (
              <Link href={section.secondary_href || "/about"} className="btn btn-soft">
                {section.secondary_label}
              </Link>
            )}
          </div>
        </div>
        <div className="relative -mx-6 lg:mr-[-4rem] lg:ml-0">
          <div className="gingham shells-all absolute inset-0 -rotate-2" />
          <div className="relative mx-auto aspect-[10/9.4] w-[88%] lg:aspect-[10/8.6] lg:w-[84%] lg:-translate-x-6">
            {photos.length > 0
              ? photos.map((src, i) => (
                  <div
                    key={src}
                    className="set-down absolute rounded-[1.1rem] bg-paper p-3 shadow-lift"
                    style={{ ...prints[i], ...(photos.length === 1 && { width: "88%" }), "--i": i } as React.CSSProperties}
                  >
                    <div className={`relative overflow-hidden rounded-lg ${photos.length === 1 ? "aspect-[5/4]" : "aspect-[4/5]"}`}>
                      <Image src={mediaUrl(src)} alt="" fill sizes="(min-width: 1024px) 400px, 50vw" loading="eager" className="object-cover" />
                    </div>
                  </div>
                ))
              : pieces.map((p, i) => {
                  const box = {
                    className: "set-down absolute transition-[scale,rotate] duration-300 ease-soft hover:z-10 hover:scale-105 focus-visible:z-10",
                    style: { left: `${p.x}%`, top: `${p.y}%`, width: `${p.w}%`, rotate: `${p.r}deg`, "--i": i } as React.CSSProperties,
                  };
                  const picture = <Image src={`/assets/cutouts/${p.src}.webp`} alt="" width={760} height={760} loading="eager" fetchPriority={p.src === "penguin" ? "high" : "auto"} sizes={`(min-width: 1024px) ${p.w * 6}px, ${p.w}vw`} className="sticker h-auto w-full" />;
                  // A piece the owner has hidden or deleted stays as decoration and stops being a link
                  return live.has(p.slug) ? (
                    <Link key={p.src} href={`/product/${p.slug}`} aria-label={p.alt} {...box}>
                      {picture}
                    </Link>
                  ) : (
                    <div key={p.src} {...box}>
                      {picture}
                    </div>
                  );
                })}
            {photos.length === 0 && (
              <div className="pointer-events-none absolute inset-0 text-paper [&_svg]:drop-shadow-[0_1px_1px_rgb(40_60_30/0.6)]" aria-hidden>
                <Doodle shape="rays" i={0} width={4} className="absolute top-[13%] left-[43%] w-[7%] rotate-[-8deg]" />
                <Doodle shape="sparkle" i={2} width={4} className="absolute top-[52%] left-[-3%] w-[5%]" />
                <Doodle shape="heart" i={3} width={4} className="absolute top-[7%] left-[55%] w-[6%] rotate-12" />
                <Doodle shape="sparkle" i={4} width={4} className="absolute top-[62%] left-[91%] w-[4%]" />
                <Doodle shape="brackets" i={5} width={4} className="absolute top-[74%] left-[95.5%] w-[4%]" />
                <span className="write absolute text-leaf top-[92%] left-[4%] -rotate-3 font-hand text-[clamp(1.2rem,2.3vw,2.1rem)] leading-none font-bold tracking-wide">bunny in dungarees</span>
                <span className="write absolute text-leaf top-[59%] left-[65%] rotate-3 font-hand text-[clamp(1.2rem,2.3vw,2.1rem)] leading-none font-bold tracking-wide">bear shoes</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
