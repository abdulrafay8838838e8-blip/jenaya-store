import { type Page, expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/** Second pass: the cases shop.spec.ts does not reach. Runs after it, on the same throwaway database. */
test.describe.configure({ mode: "serial" });
const url = process.env.TEST_SUPABASE_URL ?? "http://localhost:54321";
const key = process.env.TEST_SUPABASE_KEY!;
const anon = () => createClient(url, key, { auth: { persistSession: false } });
const photo = (n: string) => `public/assets/photos/${n}.webp`;
const toast = (p: Page, text: string | RegExp) => expect(p.getByText(text).last()).toBeVisible();
let admin: Page;
let db: ReturnType<typeof anon>; // signed in as the owner, to read the database directly
const NAME = "TEST PRODUCT Moon Pouch";
let orderNumber = "";

test.beforeAll(async ({ browser }) => {
  admin = await (await browser.newContext()).newPage();
  db = anon();
  await db.auth.signInWithPassword({ email: "owner@example.com", password: "correct horse battery" });
});

test("sign-in works, returns to the page asked for, and survives a refresh and a new tab", async () => {
  await admin.goto("/admin/orders");
  await admin.getByLabel("Email address").fill("owner@example.com");
  await admin.getByLabel("Password").fill("correct horse battery");
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin).toHaveURL(/\/admin\/orders$/);
  await admin.reload();
  await expect(admin.getByRole("heading", { name: "Orders" })).toBeVisible();
  const tab = await admin.context().newPage();
  await tab.goto("/admin/products");
  await expect(tab.getByRole("heading", { name: "Products" })).toBeVisible();
  await tab.close();
});

test("business day, steps 1 to 7: the owner creates and publishes a test product", async () => {
  await admin.goto("/admin/products/new");
  await admin.getByLabel("Name", { exact: true }).fill(NAME);
  await admin.getByLabel("Full description").fill("First paragraph.\n\n- soft\n- small");
  await admin.getByLabel("Regular price").fill("850");
  await admin.getByLabel("How many are ready to sell?").fill("3");
  await admin.getByLabel("Category").selectOption({ label: "Crochet Bags" });
  await admin.getByLabel("Tags").fill("moon, test");
  await admin.locator('input[type="file"]').setInputFiles([photo("navy"), photo("shoes")]);
  await expect(admin.getByAltText("Photo 2")).toBeVisible();
  await admin.getByRole("button", { name: "Move photo 2 earlier" }).click();
  await admin.getByText("In the shop", { exact: true }).click();
  await admin.getByRole("button", { name: "Save product" }).click();
  await expect(admin).toHaveURL(/[0-9a-f-]{36}$/);

  const { data } = await db.from("products").select("*, product_images(*), categories(slug)").eq("name", NAME).single();
  expect(data).toMatchObject({ price_paisa: 85000, stock: 3, is_published: true, tags: ["moon", "test"], categories: { slug: "crochet-bags" } });
  expect(data.product_images).toHaveLength(2);
  // Real files in storage, not temporary browser addresses
  for (const i of data.product_images) {
    expect(i.storage_path).toMatch(/^products\/[0-9a-f-]{36}\.webp$/);
    const r = await fetch(`${url}/storage/v1/object/public/media/${i.storage_path}`);
    expect(r.status).toBe(200);
    expect((await r.arrayBuffer()).byteLength).toBeGreaterThan(5000);
  }
  await admin.reload();
  await expect(admin.getByRole("listitem").filter({ has: admin.getByAltText("Photo 1") }).getByLabel("Describe photo 1")).toBeVisible();
  // The order chosen by the owner was kept: the photo moved to the front is first, the main photo is unchanged
  const sorted = data.product_images.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order);
  expect(sorted.map((i: { is_primary: boolean }) => i.is_primary)).toEqual([false, true]);
});

test("business day, steps 8 to 14: a customer finds it and orders with cash on delivery", async ({ browser }) => {
  const page = await (await browser.newContext()).newPage();
  await page.goto("/shop?category=crochet-bags");
  await page.getByRole("link", { name: NAME }).click();
  await expect(page.getByRole("listitem").filter({ hasText: "soft" })).toBeVisible();
  await expect(page.getByText("You might like these too")).toBeVisible();
  await page.getByRole("button", { name: "One more" }).click();
  await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
  await page.getByRole("button", { name: "Close" }).click();
  await page.goto("/product/daisy-coaster-set");
  await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
  await page.getByRole("link", { name: "View cart" }).click();
  // 2 x 850 + 1 x 1000 = 2700, plus 250 delivery
  await expect(page.getByTestId("total")).toHaveText("Rs 2,950");
  await page.getByRole("button", { name: "Remove Daisy Coaster Set" }).click();
  await expect(page.getByTestId("total")).toHaveText("Rs 1,950");
  await page.getByRole("link", { name: "Check out" }).click();
  await page.getByLabel("Full name").fill("TEST CUSTOMER Audit");
  await page.getByLabel("Phone number").fill("0345 0000001");
  await page.getByLabel("Email address").first().fill("test-audit@example.com");
  await page.getByLabel("Complete delivery address").fill("TEST ADDRESS, House 1, Street 1");
  await page.getByLabel("City").fill("Islamabad");
  await page.getByLabel("Postal code").fill("44000");
  await page.getByLabel("Notes for us").fill("TEST ORDER, please ignore");
  await page.getByText("Cash on delivery", { exact: true }).click();
  await page.getByRole("button", { name: "Place order" }).dblclick(); // an impatient double click
  await expect(page.getByRole("heading", { name: "Thank you, TEST" })).toBeVisible();
  await expect(page.getByText("Please keep Rs 1,950 ready for the courier.")).toBeVisible();
  orderNumber = (await page.getByTestId("order-number").textContent())!;
});

test("business day, step 15: every field reached the database correctly", async () => {
  const { data, error } = await db.from("orders").select("*, order_items(*), payments(*), order_status_history(*)").eq("phone", "+923450000001");
  expect(error).toBeNull();
  expect(data).toHaveLength(1); // the double click made one order
  const o = data![0];
  expect(o).toMatchObject({ order_number: orderNumber, customer_name: "TEST CUSTOMER Audit", email: "test-audit@example.com", address: "TEST ADDRESS, House 1, Street 1", city: "Islamabad", postal_code: "44000", customer_notes: "TEST ORDER, please ignore", status: "pending", subtotal_paisa: 170000, shipping_paisa: 25000, discount_paisa: 0, total_paisa: 195000 });
  expect(o.order_items).toHaveLength(1);
  expect(o.order_items[0]).toMatchObject({ product_name: NAME, quantity: 2, unit_price_paisa: 85000, line_total_paisa: 170000 });
  expect(o.payments).toMatchObject({ method_id: "cod", status: "pending", amount_paisa: 195000 });
  expect((await db.from("products").select("stock").eq("name", NAME).single()).data!.stock).toBe(1);
});

test("business day, steps 16 to 20: every status is saved, recorded and shown to the customer", async ({ page }) => {
  const steps = [["confirmed", "Confirmed", "Confirmed"], ["in_production", "In production", "Being made"], ["ready", "Ready for dispatch", "Ready to send"], ["shipped", "Shipped", "On its way"], ["delivered", "Delivered", "Delivered"], ["pending", "Pending", "We have your order"]];
  await admin.goto(`/admin/orders?q=${orderNumber}`);
  await admin.getByRole("link", { name: orderNumber }).click();
  // The list has its own "Order status" filter, so wait for the order itself to open
  await expect(admin.getByRole("heading", { name: `Order ${orderNumber}` })).toBeVisible();
  for (const [value, label, words] of steps) {
    await admin.getByLabel("Order status").selectOption(value);
    await toast(admin, `Order is now: ${label}`);
    expect((await db.from("orders").select("status").eq("order_number", orderNumber).single()).data!.status).toBe(value);
    await page.goto("/track");
    await page.getByLabel("Order number").fill(orderNumber.toLowerCase());
    await page.getByLabel("Phone number").fill("03450000001");
    await page.getByRole("button", { name: "Find my order" }).click();
    await expect(page.locator('[aria-current="step"]')).toContainText(words);
  }
  await admin.getByRole("button", { name: "Cancel this order" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Cancel order" }).click();
  await toast(admin, "Order is now: Cancelled");
  expect((await db.from("products").select("stock").eq("name", NAME).single()).data!.stock).toBe(3); // stock came back once
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByText("This order was cancelled")).toBeVisible();
  const { data } = await db.from("orders").select("order_status_history(to_status, changed_by)").eq("order_number", orderNumber).single();
  expect(data!.order_status_history).toHaveLength(8);
  await admin.goto("/admin/orders?status=cancelled");
  await expect(admin.getByRole("link", { name: orderNumber })).toBeVisible();
  await admin.goto("/admin/orders?status=shipped");
  await expect(admin.getByRole("link", { name: orderNumber })).toHaveCount(0);
});

test("hiding, featuring and marking a product sold out reach the shop", async ({ page }) => {
  await admin.goto("/admin/products?q=moon+pouch");
  await admin.getByRole("button", { name: `Feature ${NAME} on the homepage` }).click();
  await toast(admin, "Featured on the homepage");
  await page.goto("/");
  await expect(page.locator("article", { hasText: NAME })).toBeVisible();
  await admin.locator("label", { hasText: `Show ${NAME} in the shop` }).click();
  await toast(admin, `${NAME} is hidden`);
  expect((await page.goto("/product/test-product-moon-pouch"))?.status()).toBe(404);
  await admin.locator("label", { hasText: `Show ${NAME} in the shop` }).click();
  await toast(admin, `${NAME} is in the shop`);
  await admin.getByLabel(`Stock of ${NAME}`).fill("0");
  await admin.getByRole("button", { name: "Save", exact: true }).click();
  await toast(admin, `${NAME}: 0 in stock`);
  await page.goto("/shop?q=moon");
  await expect(page.locator("article").getByText("Sold out")).toBeVisible();
  await expect(page.getByRole("button", { name: `Add ${NAME} to cart` })).toBeDisabled();
  await page.goto("/shop?q=moon&available=1");
  await expect(page.getByText("Nothing matches that yet")).toBeVisible();
});

test("a second product cannot take the same web address", async () => {
  await admin.goto("/admin/products/new");
  await admin.getByLabel("Name", { exact: true }).fill(NAME);
  await admin.getByRole("button", { name: "Save product" }).click();
  await toast(admin, "Another item already uses this web address. Change it slightly.");
});

test("deleting a photo removes the file from storage", async () => {
  const get = async () => (await db.from("products").select("id, product_images(storage_path)").eq("name", NAME).single()).data!;
  const before = await get();
  await admin.goto(`/admin/products/${before.id}`);
  await admin.getByRole("button", { name: "Remove photo 1" }).click();
  await admin.getByRole("button", { name: "Save product" }).click();
  await expect.poll(async () => (await get()).product_images.length).toBe(1);
  const gone = before.product_images.find((b) => b.storage_path !== undefined && !b.storage_path.startsWith("/"))!;
  const kept = (await get()).product_images[0].storage_path;
  const removed = before.product_images.map((i) => i.storage_path).find((p) => p !== kept)!;
  expect(gone).toBeTruthy();
  await expect.poll(async () => (await fetch(`${url}/storage/v1/object/public/media/${removed}`)).status).not.toBe(200);
});

test("fixed, minimum, limited and switched-off discounts", async () => {
  await admin.goto("/admin/discounts");
  await admin.getByRole("button", { name: "Create a discount" }).click();
  const box = admin.getByRole("dialog");
  await box.getByLabel("Code").fill("FLAT300");
  await box.getByLabel("Type").selectOption("fixed");
  await box.getByLabel("Amount off").fill("300");
  await box.getByLabel("Smallest order (optional)").fill("2000");
  await box.getByRole("button", { name: "Save discount" }).click();
  await expect(admin.getByRole("cell", { name: "FLAT300", exact: true })).toBeVisible();
  const { data: p } = await db.from("products").select("id").eq("slug", "daisy-coaster-set").single();
  const quote = async (q: number, code: string) => (await anon().rpc("quote_cart", { p_items: [{ product_id: p!.id, variant_id: null, quantity: q }], p_code: code })).data;
  expect((await quote(1, "FLAT300")).discount.state).toBe("min_order");
  expect(await quote(2, "flat300")).toMatchObject({ subtotal_paisa: 200000, discount_paisa: 30000, shipping_paisa: 25000, total_paisa: 195000 });
  await admin.getByRole("button", { name: "Edit FLAT300" }).click();
  await box.getByText("Switched on").click();
  await box.getByRole("button", { name: "Save discount" }).click();
  await expect.poll(async () => (await quote(2, "FLAT300")).discount.state).toBe("not_found");
});

test("free delivery starts exactly at the threshold", async () => {
  const { data: p } = await db.from("products").select("id, stock").eq("slug", "daisy-coaster-set").single();
  await db.from("products").update({ stock: 10 }).eq("id", p!.id);
  const q = async (n: number) => (await anon().rpc("quote_cart", { p_items: [{ product_id: p!.id, variant_id: null, quantity: n }] })).data;
  expect((await q(4)).shipping_paisa).toBe(25000);
  expect((await q(5)).shipping_paisa).toBe(0);
  const over = await q(11);
  expect(over.lines[0].state).toBe("insufficient_stock");
  expect(over.can_checkout).toBe(false);
});

test("bank transfer details reach the customer's order page", async ({ page }) => {
  await admin.goto("/admin/settings");
  await admin.getByRole("button", { name: "Edit Bank transfer" }).click();
  await admin.getByLabel("Account name").fill("TEST ACCOUNT NAME");
  await admin.getByLabel("Account number or IBAN").fill("TEST-IBAN-000");
  await admin.getByText("Offer this at checkout").click();
  await admin.getByRole("button", { name: "Save Bank transfer" }).click();
  await toast(admin, "Bank transfer saved");
  await page.goto("/product/daisy-coaster-set");
  await page.getByRole("button", { name: "Add to cart", exact: true }).first().click();
  await page.getByRole("link", { name: "Check out" }).click();
  await page.getByLabel("Full name").fill("TEST CUSTOMER Bank");
  await page.getByLabel("Phone number").fill("0345 0000002");
  await page.getByLabel("Email address").first().fill("test-bank@example.com");
  await page.getByLabel("Complete delivery address").fill("TEST ADDRESS, House 2");
  await page.getByLabel("City").fill("Multan");
  await page.getByText("Bank transfer", { exact: true }).click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("TEST-IBAN-000")).toBeVisible();
  await expect(page.getByText("TEST ACCOUNT NAME")).toBeVisible();
});

test("a rejected receipt can be sent again", async ({ page }) => {
  const { data: o } = await db.from("orders").select("id, order_number, access_token").eq("phone", "+923450000002").single();
  await page.goto(`/order/${o!.order_number}?t=${o!.access_token}`);
  await page.locator("#receipt").setInputFiles(photo("star"));
  await page.getByRole("button", { name: "Send receipt" }).click();
  await expect(page.getByRole("heading", { name: "We are checking your payment" })).toBeVisible();
  await admin.goto(`/admin/orders/${o!.id}`);
  await admin.getByRole("button", { name: "Reject receipt" }).click();
  await toast(admin, "Payment is now: Proof rejected");
  await page.reload();
  await expect(page.getByText(/could not match your last receipt/)).toBeVisible();
  await page.locator("#receipt").setInputFiles(photo("blue"));
  await page.getByRole("button", { name: "Send receipt" }).click();
  await expect(page.getByRole("heading", { name: "We are checking your payment" })).toBeVisible();
});

test("categories can be edited, hidden and reordered", async ({ page }) => {
  await admin.goto("/admin/categories");
  await admin.getByRole("button", { name: "Edit Accessories" }).click();
  const box = admin.getByRole("dialog");
  await box.getByLabel("Description").fill("TEST DESCRIPTION for accessories");
  await box.getByText("Show in the shop").click();
  await box.getByRole("button", { name: "Save category" }).click();
  await toast(admin, "Category saved");
  await page.goto("/shop?category=accessories");
  await expect(page.getByText("TEST DESCRIPTION for accessories")).toBeVisible();
  await admin.getByRole("button", { name: "Move Baby Shoes up" }).click();
  await toast(admin, "Order updated");
  await page.goto("/shop");
  await expect(page.getByRole("navigation", { name: "Categories" }).getByRole("link").nth(3)).toHaveText("Baby Shoes");
});

test("homepage sections can be hidden and moved, and the gallery changed", async ({ page }) => {
  await admin.goto("/admin/homepage");
  await admin.getByRole("button", { name: "Edit Newsletter" }).click();
  await admin.getByText("Show this on the site").click();
  await admin.getByRole("button", { name: "Save section" }).click();
  await toast(admin, "Newsletter saved");
  await admin.getByRole("button", { name: "Close Newsletter" }).click();
  await admin.getByRole("button", { name: "Move Featured products up" }).click();
  await toast(admin, "Order updated");
  await admin.getByRole("button", { name: "Edit Instagram gallery" }).click();
  await admin.getByLabel("Instagram link for photo 1").fill("https://example.com/x");
  await admin.getByRole("button", { name: "Save gallery" }).click();
  await toast(admin, "Use a link that starts with https://www.instagram.com/");
  await admin.getByLabel("Instagram link for photo 1").fill("https://www.instagram.com/p/TEST/");
  await admin.getByRole("button", { name: "Save gallery" }).click();
  await toast(admin, "Gallery saved");
  await page.goto("/");
  await expect(page.locator('a[href="https://www.instagram.com/p/TEST/"]')).toBeVisible();
  await expect(page.getByRole("heading", { name: "Hear about new pieces first" })).toHaveCount(0);
  const heads = await page.locator("main h2").allTextContents();
  expect(heads.indexOf("Fresh off the hook")).toBeLessThan(heads.indexOf("Find your little thing"));
});

test("brand name, own logo, email and address reach the shop", async ({ page }) => {
  await admin.goto("/admin/settings");
  const form = admin.locator("#contact");
  await form.locator('input[type="file"]').setInputFiles(photo("heart"));
  await expect(form.getByText("Replace picture")).toBeVisible();
  await form.getByLabel("Contact email").fill("test-shop@example.com");
  await form.getByLabel("Business address").fill("TEST BUSINESS ADDRESS");
  await form.getByRole("button", { name: "Save" }).click();
  await toast(admin, "Shop details saved");
  await page.goto("/contact");
  await expect(page.locator("main").getByText("test-shop@example.com")).toBeVisible();
  await expect(page.locator("main").getByText("TEST BUSINESS ADDRESS")).toBeVisible();
  await expect(page.locator("header").getByRole("img", { name: "Jenaya" })).toHaveAttribute("src", /storage/);
  await form.getByRole("button", { name: "Remove" }).click();
  await form.getByRole("button", { name: "Save" }).click();
  await expect.poll(async () => (await db.from("store_settings").select("logo_path").single()).data!.logo_path).toBeNull();
});

test("a repeated newsletter sign-up is stored once", async () => {
  for (const e of ["Twice@Example.com", "twice@example.com "]) expect((await anon().rpc("subscribe_newsletter", { p_email: e })).error).toBeNull();
  expect((await db.from("newsletter_subscribers").select("id").eq("email", "twice@example.com")).data).toHaveLength(1);
});

test("the books balance: no orphans, no wrong totals, stock matches options", async () => {
  const { data: orders } = await db.from("orders").select("*, order_items(line_total_paisa), payments(amount_paisa), customers(id)");
  expect(orders!.length).toBeGreaterThan(3);
  for (const o of orders!) {
    expect(o.order_items.reduce((n: number, i: { line_total_paisa: number }) => n + i.line_total_paisa, 0)).toBe(o.subtotal_paisa);
    expect(o.total_paisa).toBe(o.subtotal_paisa - o.discount_paisa + o.shipping_paisa);
    expect(o.payments.amount_paisa).toBe(o.total_paisa);
    expect(o.customers).toBeTruthy();
  }
  expect(new Set(orders!.map((o) => o.order_number)).size).toBe(orders!.length);
  const { data: products } = await db.from("products").select("stock, product_variants(stock, is_active)");
  for (const p of products!) if (p.product_variants.length) expect(p.stock).toBe(p.product_variants.filter((v) => v.is_active).reduce((n, v) => n + v.stock, 0));
});

test("no broken pictures, links, errors or sideways scrolling at five screen sizes", async ({ browser }) => {
  test.setTimeout(240_000);
  const paths = ["/", "/shop", "/product/cat-keychains", "/product/star-bag", "/cart", "/checkout", "/track", "/contact", "/about", "/faq", "/shipping", "/returns", "/privacy", "/terms"];
  const links = new Set<string>();
  for (const [width, height] of [[1440, 900], [1366, 768], [768, 1024], [390, 844], [320, 640]]) {
    const ctx = await browser.newContext({ viewport: { width, height }, isMobile: width < 500, hasTouch: width < 500, reducedMotion: "reduce" });
    const p = await ctx.newPage();
    const problems: string[] = [];
    p.on("console", (m) => m.type() === "error" && problems.push(`${width} ${p.url()} ${m.text()}`));
    p.on("pageerror", (e) => problems.push(`${width} ${p.url()} ${e.message}`));
    for (const path of paths) {
      await p.goto(path);
      const r = await p.evaluate(async () => {
        for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((d) => setTimeout(d, 25)); }
        const imgs = [...document.images];
        await Promise.all(imgs.map((i) => (i.complete ? 0 : new Promise((d) => { i.onload = i.onerror = d; setTimeout(d, 4000); }))));
        const small = [...document.querySelectorAll("main p, main a, main button, main li, footer a")].filter((e) => e.textContent?.trim() && (e as HTMLElement).offsetParent && parseFloat(getComputedStyle(e).fontSize) < 13).length;
        return { over: document.documentElement.scrollWidth - innerWidth, broken: imgs.filter((i) => i.offsetParent && !i.naturalWidth).map((i) => i.src), small, links: [...document.querySelectorAll("a[href^='/']")].map((a) => a.getAttribute("href")!) };
      });
      expect(r.over, `${width} ${path} scrolls sideways`).toBeLessThanOrEqual(0);
      expect(r.broken, `${width} ${path} broken pictures`).toEqual([]);
      expect(r.small, `${width} ${path} text under 13px`).toBe(0);
      r.links.forEach((l) => links.add(l));
    }
    expect(problems).toEqual([]);
    await ctx.close();
  }
  const base = process.env.TEST_URL ?? "http://localhost:3000";
  for (const l of links) expect((await fetch(base + l)).status, l).toBe(200);
});

test("a forgotten password can be reset by email", async ({ browser }) => {
  test.skip(!process.env.TEST_MAIL_FILE, "Needs a local mail catcher");
  const { readFileSync } = await import("node:fs");
  const page = await (await browser.newContext()).newPage();
  await page.goto("/admin/login");
  await page.getByRole("link", { name: "I forgot my password" }).click();
  await expect(page.getByRole("heading", { name: "Forgotten password" })).toBeVisible();
  await page.getByLabel("Email address").fill("nobody-here@example.com");
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText(/If that address has an account/)).toBeVisible(); // same words for unknown addresses
  await page.goto("/admin/forgot");
  await page.getByLabel("Email address").fill("owner@example.com");
  await page.getByRole("button", { name: "Send me a link" }).click();
  await expect(page.getByText(/If that address has an account/)).toBeVisible();
  let link = "";
  await expect(() => { link = readFileSync(process.env.TEST_MAIL_FILE!, "utf8").match(/href="([^"]+)"/)![1].replace(/&amp;/g, "&"); }).toPass({ timeout: 8000 });

  const thief = await (await browser.newContext()).newPage(); // the link is useless in another browser
  await thief.goto("/admin/reset");
  await expect(thief).toHaveURL(/\/admin\/forgot\?expired=1/);

  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
  await page.getByLabel("New password").fill("short");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByText("Use between 10 and 72 characters.")).toBeVisible();
  await page.getByLabel("New password").fill("brand new pass phrase");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page.getByRole("heading", { name: /Hello, Test/ })).toBeVisible();
  expect((await anon().auth.signInWithPassword({ email: "owner@example.com", password: "correct horse battery" })).error).toBeTruthy();
  expect((await anon().auth.signInWithPassword({ email: "owner@example.com", password: "brand new pass phrase" })).error).toBeNull();
});
