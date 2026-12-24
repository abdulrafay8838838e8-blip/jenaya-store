import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Prose } from "@/components/store/prose";
import { getPage } from "@/lib/data";

type Props = { params: Promise<{ page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await getPage((await params).page);
  return page ? { title: page.title, robots: page.is_approved ? undefined : { index: false } } : { title: "Not found" };
}

export default async function InfoPage({ params }: Props) {
  const page = await getPage((await params).page);
  if (!page) notFound();
  return (
    <article className="wrap max-w-[860px] pt-10 lg:pt-16">
      <h1>{page.title}</h1>
      {!page.is_approved && <p className="mt-6 rounded-3xl bg-butter px-6 py-4">This page is a draft. Its wording is waiting for the shop owner&apos;s approval, and the marked parts are still to be filled in.</p>}
      <div className="mt-9 text-lg"><Prose text={page.body} /></div>
      <p className="mt-12 text-moss">Still have a question? <Link href="/contact" className="link text-leaf">Send us a message</Link></p>
    </article>
  );
}
