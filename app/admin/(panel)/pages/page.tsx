import type { Metadata } from "next";
import { PageEditor } from "@/components/admin/page-editor";
import { PageHead } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import type { ContentPage } from "@/lib/types";

export const metadata: Metadata = { title: "Pages and policies" };

export default async function Pages() {
  const { db } = await requireAdmin();
  const { data, error } = await db.from("content_pages").select("*");
  if (error) throw new Error(error.message);
  const order = ["about", "faq", "shipping", "returns", "privacy", "terms"];
  const pages = (data as ContentPage[]).sort((a, b) => order.indexOf(a.slug) - order.indexOf(b.slug));
  return (
    <>
      <PageHead title="Pages and policies" note="Words in [square brackets] are gaps only you can fill in. Approve a page once every word is right, and its draft notice goes away." />
      <PageEditor pages={pages} />
    </>
  );
}
