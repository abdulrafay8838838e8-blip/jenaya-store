import type { Metadata } from "next";
import { HomepageEditor } from "@/components/admin/homepage-editor";
import { requireAdmin } from "@/lib/auth";
import type { InstagramPost, Section } from "@/lib/types";

export const metadata: Metadata = { title: "Homepage" };

export default async function Homepage() {
  const { db } = await requireAdmin();
  const [sections, products, posts] = await Promise.all([
    db.from("homepage_sections").select("*").order("sort_order"),
    db.from("products").select("id, name, is_featured, is_published").order("name"),
    db.from("instagram_posts").select("*").order("sort_order"),
  ]);
  const error = sections.error ?? products.error ?? posts.error;
  if (error) throw new Error(error.message);
  return <HomepageEditor sections={sections.data as Section[]} products={products.data!} posts={posts.data as InstagramPost[]} />;
}
