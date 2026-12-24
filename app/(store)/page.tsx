import Image from "next/image";
import Link from "next/link";
import { Doodle } from "@/components/store/doodles";
import { Hero } from "@/components/store/hero";
import { Newsletter } from "@/components/store/newsletter";
import { ProductCard } from "@/components/store/product-card";
import { getCategories, getFeatured, getInstagram, getLiveSlugs, getSections, getSettings } from "@/lib/data";
import { mediaUrl } from "@/lib/format";
import type { Category, InstagramPost, Section } from "@/lib/types";

const blocks = ["bg-lavender", "bg-mist", "bg-pink", "bg-butter", "bg-cream"];

function Categories({ section, categories }: { section: Section; categories: Category[] }) {
  if (!categories.length) return null;
  return (
    <section className="wrap pt-16 lg:pt-20">
      <h2>{section.heading}</h2>
      {section.body && <p className="mt-3 max-w-xl text-lg text-moss">{section.body}</p>}
      <ul className="-mx-5 mt-10 flex snap-x scroll-pl-5 gap-4 overflow-x-auto px-5 pt-10 sm:scroll-pl-8 pb-3 sm:-mx-8 sm:px-8 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-5 lg:overflow-visible lg:px-0">
        {categories.map((c, i) => {
          const cutout = !c.image_path || c.image_path.includes("/cutouts/") || c.image_path.endsWith(".svg");
          return (
            <li key={c.id} className="w-[42vw] max-w-56 shrink-0 snap-start sm:w-52 lg:w-auto lg:max-w-none">
              <Link href={`/shop?category=${c.slug}`} className="group block">
                <span className={`relative block aspect-square rounded-tile ${blocks[i % blocks.length]} ${cutout ? "" : "overflow-hidden"}`}>
                  <Image
                    src={c.image_path ? mediaUrl(c.image_path) : "/assets/yarn.svg"}
                    alt=""
                    fill
                    unoptimized={!c.image_path || c.image_path.endsWith(".svg")}
                    sizes="(min-width: 1024px) 230px, 42vw"
                    className={cutout ? "sticker -translate-y-[15%] object-contain p-[3%] transition-transform duration-300 ease-soft group-hover:-translate-y-[19%] group-hover:rotate-3" : "object-cover"}
                  />
                </span>
                <span className="mt-3.5 block px-1 font-display text-[1.35rem] leading-tight group-hover:underline group-hover:decoration-yarn group-hover:decoration-2 group-hover:underline-offset-4">{c.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Story({ section }: { section: Section }) {
  const photo = section.images[0];
  return (
    <section className="pt-24">
      <div className="shells-top bg-lavender">
        <div className="wrap grid items-center gap-10 pt-24 pb-20 md:grid-cols-2 lg:gap-20">
          <div className="relative mx-auto w-full max-w-md">
            {photo ? (
              <div className="-rotate-2 rounded-[1.1rem] bg-paper p-3 shadow-lift">
                <div className="relative aspect-[4/5] overflow-hidden rounded-lg">
                  <Image src={mediaUrl(photo)} alt="" fill sizes="(min-width: 768px) 440px, 90vw" className="object-cover" />
                </div>
              </div>
            ) : (
              <>
                <Image src="/assets/yarn.svg" alt="" width={460} height={430} unoptimized className="sticker w-full -rotate-3" />
                <Doodle shape="rays" className="absolute -top-6 left-[14%] w-16 -rotate-12 text-paper" width={4} />
              </>
            )}
          </div>
          <div>
            <h2>{section.heading}</h2>
            <p className="mt-5 max-w-lg text-lg whitespace-pre-line">{section.body}</p>
            {section.primary_label && (
              <Link href={section.primary_href || "/about"} className="btn btn-main mt-8">
                {section.primary_label}
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

function Instagram({ section, posts, url }: { section: Section; posts: InstagramPost[]; url: string }) {
  if (!posts.length) return null;
  const href = section.primary_href || url;
  return (
    <section className="wrap pt-24">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <h2>{section.heading}</h2>
          {section.body && <p className="mt-3 text-lg text-moss">{section.body}</p>}
        </div>
        {section.primary_label && (
          <a href={href} target="_blank" rel="noreferrer" className="btn btn-soft">
            {section.primary_label}
          </a>
        )}
      </div>
      <ul className="mt-9 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
        {posts.slice(0, 6).map((p) => (
          <li key={p.id}>
            <a href={p.link || href} target="_blank" rel="noreferrer" className="group relative block aspect-[4/5] overflow-hidden rounded-2xl bg-cream">
              <Image src={mediaUrl(p.image_path)} alt={p.caption || "A Jenaya post on Instagram"} fill sizes="(min-width: 1024px) 200px, (min-width: 640px) 33vw, 50vw" className="object-cover transition-transform duration-500 ease-soft group-hover:scale-105" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function Home() {
  const [sections, categories, featured, posts, settings, slugs] = await Promise.all([getSections(), getCategories(), getFeatured(), getInstagram(), getSettings(), getLiveSlugs()]);
  return (
    <>
      {sections
        .filter((s) => s.is_visible)
        .map((s) => {
          switch (s.key) {
            case "hero":
              return <Hero key={s.key} section={s} live={new Set(slugs)} />;
            case "categories":
              return <Categories key={s.key} section={s} categories={categories} />;
            case "featured":
              return featured.length ? (
                <section key={s.key} className="wrap pt-20 lg:pt-24">
                  <div className="flex flex-wrap items-end justify-between gap-5">
                    <div>
                      <h2>{s.heading}</h2>
                      {s.body && <p className="mt-3 text-lg text-moss">{s.body}</p>}
                    </div>
                    {s.primary_label && (
                      <Link href={s.primary_href || "/shop"} className="link">
                        {s.primary_label}
                      </Link>
                    )}
                  </div>
                  <div className="mt-9 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 lg:grid-cols-4">
                    {featured.map((p) => (
                      <ProductCard key={p.id} product={p} settings={settings} />
                    ))}
                  </div>
                </section>
              ) : null;
            case "story":
              return <Story key={s.key} section={s} />;
            case "instagram":
              return <Instagram key={s.key} section={s} posts={posts} url={settings.instagram_url} />;
            case "newsletter":
              return (
                <section key={s.key} className="wrap pt-24">
                  <div className="grid items-center gap-8 rounded-[2.25rem] bg-butter px-6 py-12 sm:px-12 md:grid-cols-2 lg:px-16 lg:py-16">
                    <div>
                      <h2>{s.heading}</h2>
                      <p className="mt-3 max-w-md text-lg">{s.body}</p>
                    </div>
                    <Newsletter label={s.primary_label || "Subscribe"} />
                  </div>
                </section>
              );
            default:
              return null;
          }
        })}
    </>
  );
}
