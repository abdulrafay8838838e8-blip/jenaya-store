"use server";

import { revalidatePath, updateTag } from "next/cache";
import { z } from "zod";
import { currentAdmin } from "@/lib/auth";
import { STORE_TAG } from "@/lib/data";
import { explainAdmin } from "@/lib/errors";
import { ORDER_STATUSES, type OrderStatus, PAYMENT_STATUSES, type PaymentStatus, type Result } from "@/lib/types";

type Db = Awaited<ReturnType<typeof currentAdmin>>["db"];
type DbError = { message: string; code?: string; details?: string | null };

/** Every admin write goes through here: check the role, validate, write, then refresh the shop. */
async function write<S extends z.ZodType, T = undefined>(schema: S, input: unknown, run: (db: Db, v: z.output<S>) => Promise<{ error: DbError | null; data?: T }>): Promise<Result<T>> {
  const { db, admin } = await currentAdmin();
  if (!admin) return { ok: false, message: "Your session has ended. Sign in again." };
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[i.path.join(".") || "form"] ??= i.message;
    return { ok: false, message: Object.values(fields)[0] ?? "Check the details and try again.", fields };
  }
  try {
    const { error, data } = await run(db, parsed.data);
    if (error) return { ok: false, message: explainAdmin(error) };
    updateTag(STORE_TAG);
    revalidatePath("/admin", "layout");
    return { ok: true, data: data as T };
  } catch (e) {
    console.error("Admin save failed:", e);
    return { ok: false, message: "The database did not answer. Nothing was changed. Try again in a moment." };
  }
}

const uuid = z.uuid();
const text = (max: number) => z.string().trim().max(max, `Keep this under ${max} characters.`);
const slug = z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and single dashes.").max(80);
const paisa = z.number().int().min(0).max(100_000_000_000);
const stock = z.number({ error: "Enter a whole number." }).int("Enter a whole number.").min(0, "Stock cannot be below zero.").max(100_000);
/** Files we uploaded, or pictures shipped with the site. Never an outside address. */
const mediaPath = z.string().max(300).regex(/^(\/assets\/|(products|categories|homepage|instagram|brand)\/)[\w./-]+$/, "That picture is not in the shop's storage.");
const link = z.string().trim().max(300).refine((v) => v === "" || /^(\/(?!\/)|https:\/\/)/.test(v), "Start the link with / for this site, or https:// for another site.");

// ------------------------------------------------------------------ pictures
const folders = ["products", "categories", "homepage", "instagram", "brand"] as const;
const exts: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png", "image/avif": "avif" };

export async function startUploads(folder: string, types: string[]): Promise<Result<{ path: string; url: string }[]>> {
  const { db, admin } = await currentAdmin();
  if (!admin) return { ok: false, message: "Your session has ended. Sign in again." };
  const parsed = z.object({ folder: z.enum(folders), types: z.array(z.string().refine((t) => t in exts)).min(1).max(20) }).safeParse({ folder, types });
  if (!parsed.success) return { ok: false, message: "Upload JPG, PNG, WebP or AVIF pictures, up to 20 at a time." };
  const out = [];
  for (const t of parsed.data.types) {
    const path = `${parsed.data.folder}/${crypto.randomUUID()}.${exts[t]}`;
    const { data, error } = await db.storage.from("media").createSignedUploadUrl(path);
    if (error) return { ok: false, message: "The picture storage did not accept the upload. Try again." };
    out.push({ path, url: data.signedUrl });
  }
  return { ok: true, data: out };
}

/** Deletes files that nothing uses any more. A duplicated product can share a picture, so usage is checked first. */
async function discard(db: Db, paths: (string | null | undefined)[]) {
  const own = paths.filter((p): p is string => !!p && !p.startsWith("/"));
  if (!own.length) return;
  const { data: used } = await db.from("product_images").select("storage_path").in("storage_path", own);
  const free = own.filter((p) => !used?.some((u) => u.storage_path === p));
  if (free.length) {
    const { error } = await db.storage.from("media").remove(free);
    if (error) console.error("Old pictures were not removed:", error.message);
  }
}

// ------------------------------------------------------------------ products
const product = z
  .object({
    id: uuid.nullable(),
    name: text(140).min(1, "Give the product a name."),
    slug,
    category_id: uuid.nullable(),
    short_description: text(300),
    description: text(6000),
    price_paisa: paisa,
    sale_price_paisa: paisa.min(1).nullable(),
    sku: text(60).transform((v) => v || null),
    tags: z.array(text(40).min(1)).max(20),
    allows_customization: z.boolean(),
    customization_prompt: text(200),
    production_time: text(120),
    is_featured: z.boolean(),
    is_published: z.boolean(),
    is_sold_out: z.boolean(),
    stock,
    stock_was: stock,
    images: z.array(z.object({ id: uuid.nullable(), storage_path: mediaPath, alt: text(200), is_primary: z.boolean(), is_cutout: z.boolean() })).max(20),
    variants: z
      .array(
        z.object({
          id: uuid.nullable(),
          color_name: text(40).transform((v) => v || null).nullable(),
          color_hex: z.string().regex(/^#[0-9a-f]{6}$/i).nullable(),
          size: text(40).transform((v) => v || null).nullable(),
          price_paisa: paisa.min(1).nullable(),
          stock,
          stock_was: stock,
          is_active: z.boolean(),
        }),
      )
      .max(60),
  })
  .refine((p) => p.sale_price_paisa == null || p.sale_price_paisa < p.price_paisa, { path: ["sale_price_paisa"], message: "The sale price must be lower than the regular price." })
  .refine((p) => p.variants.every((v) => v.color_name || v.size), { path: ["variants"], message: "Give every option a colour or a size." });
export type ProductInput = z.input<typeof product>;

export async function saveProduct(input: ProductInput) {
  return write(product, input, async (db, v) => {
    if (v.images.length && !v.images.some((i) => i.is_primary)) v.images[0].is_primary = true;
    const { data, error } = await db.rpc("save_product", { p: v });
    if (!error) await discard(db, data.removed_paths);
    return { error, data: { id: data?.id as string } };
  });
}

export async function patchProduct(id: string, patch: { is_published?: boolean; is_featured?: boolean; is_sold_out?: boolean }) {
  const schema = z.object({ id: uuid, patch: z.object({ is_published: z.boolean(), is_featured: z.boolean(), is_sold_out: z.boolean() }).partial().strict() });
  return write(schema, { id, patch }, async (db, v) => ({ error: (await db.from("products").update(v.patch).eq("id", v.id)).error }));
}

export async function setStock(id: string, next: number, was: number) {
  return write(z.object({ id: uuid, next: stock, was: stock }), { id, next, was }, async (db, v) => {
    const { data, error } = await db.from("products").update({ stock: v.next }).eq("id", v.id).eq("stock", v.was).select("id");
    if (!error && !data.length) return { error: { message: "", code: "STALE" } };
    return { error };
  });
}

export async function duplicateProduct(id: string) {
  return write(uuid, id, async (db, v) => {
    const { data: p, error } = await db.from("products").select("*, product_images(*), product_variants(*)").eq("id", v).single();
    if (error) return { error };
    const copy = {
      ...p,
      id: null,
      name: `${p.name} (copy)`.slice(0, 140),
      slug: `${p.slug.slice(0, 66)}-copy-${crypto.randomUUID().slice(0, 4)}`,
      sku: null,
      is_published: false,
      is_featured: false,
      stock_was: 0,
      images: p.product_images.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order).map((i: object) => ({ ...i, id: null })),
      variants: p.product_variants.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order).map((x: object) => ({ ...x, id: null, stock_was: 0 })),
    };
    const r = await db.rpc("save_product", { p: copy });
    return { error: r.error, data: { id: r.data?.id as string } };
  });
}

export async function deleteProduct(id: string) {
  return write(uuid, id, async (db, v) => {
    const { data: images } = await db.from("product_images").select("storage_path").eq("product_id", v);
    const { error } = await db.from("products").delete().eq("id", v);
    if (!error) await discard(db, (images ?? []).map((i) => i.storage_path));
    return { error };
  });
}

// ------------------------------------------------------------------ categories
const category = z.object({ id: uuid.nullable(), name: text(80).min(1, "Give the category a name."), slug, description: text(300), image_path: mediaPath.nullable(), sort_order: z.number().int().min(0).max(999), is_visible: z.boolean() });
export async function saveCategory(input: z.input<typeof category>) {
  return write(category, input, async (db, { id, ...v }) => {
    const old = id ? (await db.from("categories").select("image_path").eq("id", id).maybeSingle()).data : null;
    const { error } = id ? await db.from("categories").update(v).eq("id", id) : await db.from("categories").insert(v);
    if (!error && old && old.image_path !== v.image_path) await discard(db, [old.image_path]);
    return { error };
  });
}
export async function deleteCategory(id: string) {
  return write(uuid, id, async (db, v) => {
    const { data, error } = await db.from("categories").delete().eq("id", v).select("image_path");
    if (!error) await discard(db, data.map((d) => d.image_path));
    return { error };
  });
}

// ------------------------------------------------------------------ orders
export async function setOrderStatus(id: string, status: OrderStatus) {
  return write(z.object({ id: uuid, status: z.enum(Object.keys(ORDER_STATUSES) as [OrderStatus]) }), { id, status }, async (db, v) => ({
    error: (await db.from("orders").update({ status: v.status }).eq("id", v.id)).error,
  }));
}
export async function setPaymentStatus(orderId: string, status: PaymentStatus) {
  return write(z.object({ id: uuid, status: z.enum(Object.keys(PAYMENT_STATUSES) as [PaymentStatus]) }), { id: orderId, status }, async (db, v) => ({
    error: (await db.from("payments").update({ status: v.status }).eq("order_id", v.id)).error,
  }));
}
export async function addOrderNote(orderId: string, body: string) {
  return write(z.object({ order_id: uuid, body: text(2000).min(1, "Write a note first.") }), { order_id: orderId, body }, async (db, v) => ({ error: (await db.from("order_notes").insert(v)).error }));
}

// ------------------------------------------------------------------ homepage and pages
const section = z.object({
  key: z.enum(["announcement", "hero", "categories", "featured", "story", "instagram", "newsletter"]),
  heading: text(140),
  body: text(1200),
  images: z.array(mediaPath).max(3),
  primary_label: text(40),
  primary_href: link,
  secondary_label: text(40),
  secondary_href: link,
  is_visible: z.boolean(),
});
export async function saveSection(input: z.input<typeof section>) {
  return write(section, input, async (db, { key, ...v }) => {
    const { data: old } = await db.from("homepage_sections").select("images").eq("key", key).single();
    const { error } = await db.from("homepage_sections").update(v).eq("key", key);
    if (!error) await discard(db, (old?.images ?? []).filter((p: string) => !v.images.includes(p)));
    return { error };
  });
}
export async function orderSections(keys: string[]) {
  return write(z.array(section.shape.key).min(1).max(7), keys, async (db, v) => {
    for (const [i, key] of v.entries()) {
      const { error } = await db.from("homepage_sections").update({ sort_order: i + 1 }).eq("key", key);
      if (error) return { error };
    }
    return { error: null };
  });
}
export async function setFeatured(ids: string[]) {
  return write(z.array(uuid).max(8, "Choose up to 8 featured products."), ids, async (db, v) => {
    const off = await db.from("products").update({ is_featured: false }).eq("is_featured", true).not("id", "in", `(${v.join(",") || "00000000-0000-0000-0000-000000000000"})`);
    if (off.error || !v.length) return { error: off.error };
    return { error: (await db.from("products").update({ is_featured: true }).in("id", v)).error };
  });
}

const posts = z.array(z.object({ image_path: mediaPath, caption: text(200), link: z.string().trim().max(300).refine((v) => v === "" || /^https:\/\/(www\.)?instagram\.com\//.test(v), "Use a link that starts with https://www.instagram.com/") })).max(12);
export async function saveInstagram(input: z.input<typeof posts>) {
  return write(posts, input, async (db, v) => {
    const { data: old, error: readError } = await db.from("instagram_posts").select("id, image_path");
    if (readError) return { error: readError };
    if (v.length) {
      const { error } = await db.from("instagram_posts").insert(v.map((p, i) => ({ ...p, sort_order: i + 1 })));
      if (error) return { error };
    }
    if (old.length) {
      const { error } = await db.from("instagram_posts").delete().in("id", old.map((o) => o.id));
      if (error) return { error };
    }
    await discard(db, old.map((o) => o.image_path).filter((p) => !v.some((n) => n.image_path === p)));
    return { error: null };
  });
}

const page = z.object({ slug: z.string().max(40), title: text(120).min(1, "Give the page a title."), body: text(20000), is_approved: z.boolean() });
export async function savePage(input: z.input<typeof page>) {
  return write(page, input, async (db, { slug: s, ...v }) => ({ error: (await db.from("content_pages").update(v).eq("slug", s)).error }));
}

// ------------------------------------------------------------------ discounts
const discount = z
  .object({
    id: uuid.nullable(),
    code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Use 3 to 30 letters, numbers or dashes."),
    kind: z.enum(["percentage", "fixed"]),
    value: z.number({ error: "Enter an amount." }).int().min(1, "Enter an amount above zero."),
    min_order_paisa: paisa,
    usage_limit: z.number().int().min(1).max(1_000_000).nullable(),
    expires_at: z.iso.datetime({ offset: true }).nullable(),
    is_active: z.boolean(),
  })
  .refine((d) => d.kind !== "percentage" || d.value <= 100, { path: ["value"], message: "A percentage cannot be over 100." });
export async function saveDiscount(input: z.input<typeof discount>) {
  return write(discount, input, async (db, { id, ...v }) => ({ error: (id ? await db.from("discount_codes").update(v).eq("id", id) : await db.from("discount_codes").insert(v)).error }));
}
export async function deleteDiscount(id: string) {
  return write(uuid, id, async (db, v) => ({ error: (await db.from("discount_codes").delete().eq("id", v)).error }));
}

// ------------------------------------------------------------------ messages
export async function markMessage(id: string, is_read: boolean) {
  return write(z.object({ id: uuid, is_read: z.boolean() }), { id, is_read }, async (db, v) => ({ error: (await db.from("contact_messages").update({ is_read: v.is_read }).eq("id", v.id)).error }));
}
export async function deleteMessage(id: string) {
  return write(uuid, id, async (db, v) => ({ error: (await db.from("contact_messages").delete().eq("id", v)).error }));
}
export async function deleteSubscriber(id: string) {
  return write(uuid, id, async (db, v) => ({ error: (await db.from("newsletter_subscribers").delete().eq("id", v)).error }));
}

// ------------------------------------------------------------------ settings
const optionalEmail = z.string().trim().max(200).refine((v) => v === "" || z.email().safeParse(v).success, "Enter a valid email address.");
const settings = z
  .object({
    brand_name: text(60).min(1, "Enter the brand name."),
    logo_path: mediaPath.nullable(),
    contact_email: optionalEmail,
    whatsapp_number: z.string().trim().max(20).refine((v) => v === "" || /^\+?[0-9 -]{10,20}$/.test(v), "Enter the full number, for example +92 300 1234567."),
    instagram_url: z.string().trim().max(200).refine((v) => v === "" || /^https:\/\/(www\.)?instagram\.com\//.test(v), "Use a link that starts with https://www.instagram.com/"),
    currency_code: z.string().trim().toUpperCase().regex(/^[A-Z]{3}$/, "Use the three-letter code, for example PKR."),
    currency_symbol: text(5).min(1, "Enter what to show before prices."),
    shipping_paisa: paisa,
    free_shipping_threshold_paisa: paisa.min(1).nullable(),
    shipping_confirmed: z.boolean(),
    business_address: text(400),
    order_policy: text(600),
    low_stock_threshold: z.number({ error: "Enter a whole number." }).int().min(0).max(1000),
  })
  .partial()
  .strict();
export async function saveSettings(input: z.input<typeof settings>) {
  return write(settings, input, async (db, v) => {
    const { data: old } = await db.from("store_settings").select("logo_path").single();
    const { error } = await db.from("store_settings").update(v).eq("id", true);
    if (!error && "logo_path" in v && old?.logo_path !== v.logo_path) await discard(db, [old?.logo_path]);
    return { error };
  });
}

const method = z
  .object({ id: z.string().max(30), name: text(60).min(1, "Give this method a name."), description: text(200), instructions: text(1000), account_title: text(100), account_number: text(60), is_manual: z.boolean(), is_enabled: z.boolean() })
  .refine((m) => !(m.is_manual && m.is_enabled && !m.account_number), { path: ["account_number"], message: "Add an account number before switching this on." });
export async function savePaymentMethod(input: z.input<typeof method>) {
  return write(method, input, async (db, { id, is_manual: _fixed, ...v }) => ({ error: (await db.from("payment_methods").update(v).eq("id", id)).error }));
}

export async function inviteAdmin(label: string) {
  return write(text(120).min(1, "Say who this code is for."), label, async (db, v) => {
    const { data, error } = await db.rpc("create_admin_invite", { p_label: v });
    return { error, data: data as string };
  });
}
export async function removeAdmin(id: string) {
  return write(uuid, id, async (db, v) => ({ error: (await db.rpc("remove_admin", { p_id: v })).error }));
}
