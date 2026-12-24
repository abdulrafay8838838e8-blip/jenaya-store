import { type Page, expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";

/**
 * End-to-end checks of the whole shop, in the order a real day would run:
 * the owner sets up, adds pieces, a customer orders, the owner fulfils.
 *
 * Needs TEST_SUPABASE_URL, TEST_SUPABASE_KEY (publishable) and TEST_SETUP_CODE (an unused owner invite)
 * for a throwaway database. See README, "Testing".
 */
test.describe.configure({ mode: "serial" });

const url = process.env.TEST_SUPABASE_URL ?? "http://localhost:54321";
const key = process.env.TEST_SUPABASE_KEY!;
const code = process.env.TEST_SETUP_CODE ?? "local-owner-code";
if (!/localhost|127\.0\.0\.1/.test(url) && !process.env.ALLOW_REMOTE_TEST_DB) throw new Error("Refusing to run tests against a database that is not local.");
const anon = () => createClient(url, key, { auth: { persistSession: false } });
const owner = { email: "owner@example.com", password: "correct horse battery" };
const photo = (n: string) => `public/assets/photos/${n}.webp`;

let admin: Page;
let orderNumber = "";
let orderUrl = "";
const buyer = { name: "Sana Malik", phone: "0300 1234567", email: "sana@example.com", address: "House 12, Street 4, Model Town", city: "Lahore" };

async function fillCheckout(p: Page, over: Partial<typeof buyer> = {}) {
  const b = { ...buyer, ...over };
  await p.getByLabel("Full name").fill(b.name);
  await p.getByLabel("Phone number").fill(b.phone);
  await p.getByLabel("Email address").first().fill(b.email);
  await p.getByLabel("Complete delivery address").fill(b.address);
  await p.getByLabel("City").fill(b.city);
}
const toast = (p: Page, text: string | RegExp) => expect(p.getByText(text).last()).toBeVisible();
async function addToCart(p: Page, slug: string) {
  await p.goto(`/product/${slug}`);
  await p.getByRole("button", { name: "Add to cart", exact: true }).first().click();
  await expect(p.getByRole("dialog", { name: "Your cart" })).toBeVisible();
}

test.beforeAll(async ({ browser }) => {
  admin = await (await browser.newContext()).newPage();
});

// ---------------------------------------------------------------- access
test("signed-out visitors cannot reach any admin screen", async ({ page }) => {
  for (const path of ["/admin", "/admin/orders", "/admin/products/new", "/admin/customers", "/admin/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login/);
  }
});

test("wrong sign-in details are refused", async ({ page }) => {
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill("nobody@example.com");
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password do not match.")).toBeVisible();
});

test("an administrator account needs a valid setup code", async () => {
  await admin.goto("/admin/setup");
  await admin.getByLabel("Setup code").fill("guess");
  await admin.getByLabel("Your name").fill("Test Owner");
  await admin.getByLabel("Email address").fill(owner.email);
  await admin.getByLabel("Password").fill(owner.password);
  await admin.getByRole("button", { name: "Create my account" }).click();
  await expect(admin.getByText("That setup code is wrong, already used or expired.")).toBeVisible();

  await admin.getByLabel("Setup code").fill(code);
  await admin.getByLabel("Password").fill(owner.password);
  await admin.getByRole("button", { name: "Create my account" }).click();
  await expect(admin.getByRole("heading", { name: "Hello, Test" })).toBeVisible();
  const cookies = await admin.context().cookies();
  expect(cookies.filter((c) => c.name.startsWith("sb-")).every((c) => c.httpOnly)).toBe(true);
});

test("a setup code works only once", async () => {
  const { data } = await anon().rpc("check_admin_invite", { p_code: code });
  expect(data).toBe(false);
});

test("an ordinary account gets no admin rights", async ({ page }) => {
  const db = anon();
  await db.auth.signUp({ email: "stranger@example.com", password: "a long password" });
  await db.auth.signInWithPassword({ email: "stranger@example.com", password: "a long password" });
  for (const t of ["orders", "customers", "payments", "profiles", "newsletter_subscribers", "contact_messages", "discount_codes", "order_notes"]) {
    const { data } = await db.from(t).select("*");
    expect(data ?? [], t).toHaveLength(0);
  }
  expect((await db.from("products").update({ price_paisa: 1 }).eq("slug", "star-bag").select()).data ?? []).toHaveLength(0);
  expect((await db.from("products").insert({ name: "x", slug: "x" })).error).toBeTruthy();
  expect((await db.from("profiles").insert({ id: (await db.auth.getUser()).data.user!.id, email: "x", role: "owner" })).error).toBeTruthy();
  expect((await db.from("admin_invites").select("*")).error).toBeTruthy();
  expect((await db.rpc("admin_dashboard")).error?.message).toBe("NOT_ALLOWED");
  expect((await db.rpc("create_admin_invite", { p_label: "me" })).error?.message).toBe("NOT_ALLOWED");
  expect((await db.storage.from("media").createSignedUploadUrl("products/x.webp")).error).toBeTruthy();
  await page.goto("/admin/login");
  await page.getByLabel("Email address").fill("stranger@example.com");
  await page.getByLabel("Password").fill("a long password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("That email and password do not match.")).toBeVisible();
});

test("anonymous visitors can read only published content", async () => {
  const db = anon();
  for (const t of ["orders", "customers", "payments", "order_items", "profiles", "newsletter_subscribers", "discount_codes", "customer_summaries"]) expect((await db.from(t).select("*")).error, t).toBeTruthy();
  expect((await db.from("orders").insert({ order_number: "X" })).error).toBeTruthy();
  expect((await db.from("store_settings").update({ shipping_paisa: 0 }).eq("id", true)).error).toBeTruthy();
});

// ---------------------------------------------------------------- owner sets up the shop
test("owner sets delivery and payment details", async () => {
  await admin.goto("/admin/settings");
  await admin.getByLabel("Delivery charge").fill("250");
  await admin.getByLabel("Free delivery from (optional)").fill("5000");
  await admin.locator("#delivery").getByRole("button", { name: "Save" }).click();
  await toast(admin, "Delivery and order settings saved");
  await admin.locator("#contact").getByLabel("WhatsApp number").fill("+92 300 0000000");
  await admin.locator("#contact").getByRole("button", { name: "Save" }).click();
  await toast(admin, "Shop details saved");

  await admin.getByRole("button", { name: "Edit JazzCash" }).click();
  await admin.getByText("Offer this at checkout").click();
  await admin.getByRole("button", { name: "Save JazzCash" }).click();
  await toast(admin, "Add an account number before switching this on.");
  await admin.getByLabel("Account name").fill("Test Account");
  await admin.getByLabel("Account number or IBAN").fill("0300 0000000");
  await admin.getByRole("button", { name: "Save JazzCash" }).click();
  await toast(admin, "JazzCash saved");
});

test("owner sees clear errors for a bad product", async () => {
  await admin.goto("/admin/products/new");
  await admin.getByRole("button", { name: "Save product" }).click();
  await toast(admin, "Give the product a name.");
  await admin.getByLabel("Name", { exact: true }).fill("Test");
  await admin.getByLabel("Regular price").fill("abc");
  await expect(admin.getByText("Enter an amount in rupees, for example 1250.")).toBeVisible();
  await admin.getByLabel("Regular price").fill("100");
  await admin.getByLabel("Sale price (optional)").fill("200");
  await admin.getByRole("button", { name: "Save product" }).click();
  await toast(admin, "The sale price must be lower than the regular price.");
  await admin.getByLabel("Sale price (optional)").fill("");
  await admin.getByText("In the shop", { exact: true }).click();
  await admin.getByRole("button", { name: "Save product" }).click();
  await toast(admin, "Add at least one photo before showing this piece in the shop.");
});

test("a file that is not a photo is refused, and the others still upload", async () => {
  await admin.goto("/admin/products/new");
  await admin.locator('input[type="file"]').setInputFiles([
    { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") },
    { name: "broken.jpg", mimeType: "image/jpeg", buffer: Buffer.from("not really a picture") },
  ]);
  await toast(admin, /notes\.txt is not a photo/);
  await toast(admin, /broken\.jpg could not be opened/);
});

test("owner creates a product with several photos and publishes it", async ({ page }) => {
  await admin.goto("/admin/products/new");
  await admin.getByLabel("Name", { exact: true }).fill("Daisy Coaster Set");
  await expect(admin.getByLabel("Web address")).toHaveValue("daisy-coaster-set");
  await admin.getByLabel("Short description").fill("Four daisy coasters.");
  await admin.getByLabel("Regular price").fill("1,200");
  await admin.getByLabel("How many are ready to sell?").fill("5");
  await admin.getByLabel("Category").selectOption({ label: "Custom Creations" });
  await admin.locator('input[type="file"]').setInputFiles([photo("heart"), photo("cats"), photo("star")]);
  await expect(admin.getByAltText("Photo 3")).toBeVisible();
  await admin.getByRole("button", { name: "Make photo 2 the main photo" }).click();
  await admin.getByRole("button", { name: "Move photo 3 earlier" }).click();
  await admin.getByText("In the shop", { exact: true }).click();
  await admin.getByRole("button", { name: "Save product" }).click();
  await expect(admin).toHaveURL(/\/admin\/products\/[0-9a-f-]{36}$/);

  await page.goto("/shop");
  await expect(page.getByRole("link", { name: "Daisy Coaster Set" })).toBeVisible();
  await page.goto("/product/daisy-coaster-set");
  await expect(page.getByText("Rs 1,200").first()).toBeVisible();
  await expect(page.getByRole("button", { name: /Show picture/ })).toHaveCount(3);
  const loaded = await page.locator("main img").first().evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth));
  expect(loaded).toBeGreaterThan(0);
});

test("a new price shows in the shop straight away", async ({ page }) => {
  await page.goto("/product/daisy-coaster-set");
  await admin.getByLabel("Regular price").fill("1500");
  await admin.getByLabel("Sale price (optional)").fill("1000");
  await admin.getByRole("button", { name: "Save product" }).click();
  // Pages are cached for minutes, so seeing this within seconds proves a save refreshes the shop
  await expect(async () => {
    await page.reload();
    await expect(page.getByText("Rs 1,000").first()).toBeVisible({ timeout: 800 });
  }).toPass({ timeout: 8000 });
  await expect(page.locator("s", { hasText: "Rs 1,500" }).first()).toBeVisible();
});

test("owner prices the cat keychains, with stock for each colour", async ({ page }) => {
  await admin.goto("/admin/products?q=cat+keychains");
  await admin.getByRole("link", { name: /Cat Keychains/ }).first().click();
  await admin.getByLabel("Regular price").fill("650");
  const stocks = admin.locator("#options").getByLabel("Stock", { exact: true });
  await expect(stocks).toHaveCount(6);
  await stocks.nth(0).fill("0");
  await stocks.nth(2).fill("4");
  await stocks.nth(4).fill("1");
  await admin.getByRole("button", { name: "Save product" }).click();
  await toast(admin, "Saved. The shop is up to date.");
  await page.goto("/product/cat-keychains");
  await expect(page.getByText("Only 1 left").or(page.getByText("In stock")).first()).toBeVisible();
  await page.getByLabel("Yellow, sold out").check({ force: true });
  await expect(page.getByRole("button", { name: "Sold out" })).toBeDisabled();
});

test("owner duplicates, hides and deletes a product", async ({ page }) => {
  await admin.goto("/admin/products?q=daisy");
  await admin.getByRole("button", { name: "Duplicate Daisy Coaster Set" }).click();
  await expect(admin.getByRole("heading", { name: "Daisy Coaster Set (copy)" })).toBeVisible();
  const slug = await admin.getByLabel("Web address").inputValue();
  expect((await page.goto(`/product/${slug}`))?.status()).toBe(404);
  await admin.getByRole("button", { name: "Delete this product" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Delete product" }).click();
  await expect(admin).toHaveURL(/\/admin\/products$/);
  // The original shares its photos with the copy, so they must survive the deletion
  await page.goto("/product/daisy-coaster-set");
  expect(await page.locator("main img").first().evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
});

test("owner manages categories", async ({ page }) => {
  await admin.goto("/admin/categories");
  await admin.getByRole("button", { name: "Add a category" }).click();
  const box = admin.getByRole("dialog");
  await box.getByLabel("Name").fill("Hair Clips");
  await box.locator('input[type="file"]').setInputFiles(photo("strawberry"));
  await expect(box.getByText("Replace picture")).toBeVisible();
  await box.getByRole("button", { name: "Save category" }).click();
  await toast(admin, "Category added");
  await page.goto("/");
  await expect(page.locator("main").getByRole("link", { name: "Hair Clips" })).toBeVisible();
  await admin.getByRole("button", { name: "Delete Hair Clips" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Delete category" }).click();
  await toast(admin, "Hair Clips was deleted");
  await page.reload();
  await expect(page.locator("main").getByRole("link", { name: "Hair Clips" })).toHaveCount(0);
});

test("hiding a piece removes its link from the homepage picture", async ({ page }) => {
  const hero = () => page.locator("main section").first().locator('a[href="/product/star-bag"]');
  await page.goto("/");
  await expect(hero()).toHaveCount(1);
  await admin.goto("/admin/products?q=star+bag");
  const toggle = admin.locator("label", { hasText: "Show Star Bag in the shop" });
  await toggle.click();
  await toast(admin, "Star Bag is hidden");
  await page.goto("/");
  await expect(hero()).toHaveCount(0);
  await toggle.click();
  await toast(admin, "Star Bag is in the shop");
});

test("owner edits the homepage", async ({ page }) => {
  await admin.goto("/admin/homepage");
  await admin.getByRole("button", { name: "Edit Announcement bar" }).click();
  await admin.getByLabel("Announcement", { exact: true }).fill("New pieces this Friday");
  await admin.getByRole("button", { name: "Save section" }).click();
  await toast(admin, "Announcement bar saved");
  await admin.getByRole("button", { name: "Close Announcement bar" }).click();
  await admin.getByRole("button", { name: "Edit Welcome" }).click();
  await admin.getByLabel("Heading").fill("Small joys, made by hand.");
  await admin.locator('input[type="file"]').setInputFiles([photo("bunny"), photo("heart")]);
  await expect(admin.getByRole("button", { name: "Remove photo" })).toHaveCount(2);
  await admin.getByRole("button", { name: "Save section" }).click();
  await toast(admin, "Welcome saved");
  await page.goto("/");
  await expect(page.getByText("New pieces this Friday")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Small joys, made by hand." })).toBeVisible();
  await page.screenshot({ path: "test-results/hero-photos.png" });
});

test("owner creates discount codes", async () => {
  await admin.goto("/admin/discounts");
  for (const [c, pct, day] of [["HELLO10", "10", ""], ["OLDCODE", "50", "2020-01-01"]]) {
    await admin.getByRole("button", { name: "Create a discount" }).click();
    const box = admin.getByRole("dialog");
    await box.getByLabel("Code").fill(c);
    await box.getByLabel("Percent off").fill(pct);
    if (c === "HELLO10") await box.getByLabel("Smallest order (optional)").fill("900");
    if (c === "HELLO10") await box.getByLabel("How many times it can be used").fill("1");
    if (day) await box.getByLabel("Last day (optional)").fill(day);
    await box.getByRole("button", { name: "Save discount" }).click();
    await expect(box).toBeHidden();
    await expect(admin.getByRole("cell", { name: c, exact: true })).toBeVisible();
  }
  await expect(admin.getByText("Expired")).toBeVisible();
});

// ---------------------------------------------------------------- customer
test("customer searches, filters and sorts", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Shop" }).click();
  await expect(page.getByRole("heading", { name: "The shop" })).toBeVisible();
  await page.getByRole("navigation", { name: "Categories" }).getByRole("link", { name: "Crochet Bags" }).click();
  await expect(page.getByText("4 pieces")).toBeVisible();
  await page.goto("/shop?q=strawberry");
  await expect(page.getByText("1 piece", { exact: true })).toBeVisible();
  await page.goto("/shop?sort=price-low");
  await expect(page.locator("article h3").first()).toHaveText("Cat Keychains");
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByLabel("Lowest price").fill("900");
  await page.getByRole("button", { name: "Show pieces" }).click();
  await expect(page.getByText("1 piece", { exact: true })).toBeVisible();
  await expect(page.locator("article h3")).toHaveText("Daisy Coaster Set");
  await page.goto("/shop?q=zzzz%25");
  await expect(page.getByText("Nothing matches that yet")).toBeVisible();
});

test("a piece without a price cannot be bought", async ({ page }) => {
  await page.goto("/product/star-bag");
  await expect(page.getByText("Ask for price").first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Ask about this piece" })).toHaveAttribute("href", /wa\.me\/923000000000/);
  const db = anon();
  const { data } = await db.from("products").select("id").eq("slug", "star-bag").single();
  const q = await db.rpc("quote_cart", { p_items: [{ product_id: data!.id, variant_id: null, quantity: 1 }] });
  expect(q.data.can_checkout).toBe(false);
});

test("empty cart is handled", async ({ page }) => {
  await page.goto("/cart");
  await expect(page.getByText("Nothing in here yet")).toBeVisible();
  await page.goto("/checkout");
  await expect(page.getByText("Nothing in here yet")).toBeVisible();
});

test("customer fills a cart, uses a code and orders with JazzCash", async ({ page }) => {
  await page.goto("/shop");
  await page.locator("article", { hasText: "Daisy Coaster Set" }).hover();
  await page.getByRole("button", { name: "Add Daisy Coaster Set to cart" }).click();
  await expect(page.getByRole("dialog", { name: "Your cart" })).toBeVisible();
  await page.getByRole("button", { name: "Close" }).click();
  await page.goto("/product/cat-keychains");
  await page.getByLabel("Pink", { exact: true }).check({ force: true });
  await page.getByRole("button", { name: "One more" }).click();
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await page.getByRole("link", { name: "View cart" }).click();
  await expect(page).toHaveURL(/\/cart$/);
  await page.reload(); // the cart survives a refresh
  await expect(page.getByTestId("total")).toHaveText("Rs 2,550"); // 1000 + 2 x 650 + 250 delivery

  await page.getByLabel("Discount code").fill("oldcode");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("The code OLDCODE has expired.")).toBeVisible();
  await page.getByRole("button", { name: "Clear it" }).click();
  await page.getByLabel("Discount code").fill("nonsense");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("We do not recognise the code NONSENSE.")).toBeVisible();
  await page.getByRole("button", { name: "Clear it" }).click();
  await page.getByLabel("Discount code").fill("hello10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("total")).toHaveText("Rs 2,320"); // 2300 - 230 + 250

  await page.getByRole("link", { name: "Check out" }).click();
  await expect(page.getByTestId("total")).toHaveText("Rs 2,320");
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByText("Enter your full name.")).toBeVisible();
  await expect(page.getByText(/Enter a valid phone number/)).toBeVisible();
  await fillCheckout(page);
  await page.getByText("JazzCash", { exact: true }).click();
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(page.getByRole("heading", { name: "Thank you, Sana" })).toBeVisible();
  orderNumber = (await page.getByTestId("order-number").textContent())!;
  orderUrl = page.url();
  expect(orderNumber).toMatch(/^JEN-[A-Z2-9]{7}$/);
  await expect(page.getByRole("button", { name: /Open cart, 0 pieces/ })).toBeVisible();
});

test("customer sends a receipt, and it is never approved by itself", async ({ page }) => {
  await page.goto(orderUrl);
  await expect(page.getByRole("heading", { name: "Pay Rs 2,320 by JazzCash" })).toBeVisible();
  await page.getByRole("button", { name: "Send receipt" }).click();
  await expect(page.getByText("Choose your receipt first.")).toBeVisible();
  await page.locator("#receipt").setInputFiles({ name: "virus.exe", mimeType: "application/x-msdownload", buffer: Buffer.from("MZ") });
  await expect(page.getByText(/That file type will not work/)).toBeVisible();
  await page.locator("#receipt").setInputFiles({ name: "big.pdf", mimeType: "application/pdf", buffer: Buffer.alloc(6 * 1024 * 1024) });
  await expect(page.getByText(/over 5 MB/)).toBeVisible();
  await page.locator("#receipt").setInputFiles(photo("cats"));
  await page.locator("#reference").fill("TX-778899");
  await page.getByRole("button", { name: "Send receipt" }).click();
  await expect(page.getByText(/We are checking your payment|Receipt sent/).first()).toBeVisible();

  const db = anon();
  const token = new URL(orderUrl).searchParams.get("t")!;
  const { data } = await db.rpc("get_order", { p_number: orderNumber, p_token: token });
  expect(data.payment.status).toBe("submitted");
  // Private files stay private, and nobody can upload into a made-up order
  expect((await db.storage.from("payment-proofs").list(token)).data ?? []).toHaveLength(0);
  expect((await db.storage.from("payment-proofs").createSignedUploadUrl(`${crypto.randomUUID()}/x.jpg`)).error).toBeTruthy();
  expect((await db.rpc("submit_payment_proof", { p_number: orderNumber, p_token: token, p_reference: "", p_path: `${token}/missing.jpg` })).error?.message).toBe("PROOF_MISSING");
});

test("order pages need the right secret", async ({ page }) => {
  expect((await page.goto(`/order/${orderNumber}`))?.status()).toBe(404);
  expect((await page.goto(`/order/${orderNumber}?t=${crypto.randomUUID()}`))?.status()).toBe(404);
});

test("customer tracks the order", async ({ page }) => {
  await page.goto("/track");
  await page.getByLabel("Order number").fill(orderNumber);
  await page.getByLabel("Phone number").fill("0311 1111111");
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByText(/No order matches/)).toBeVisible();
  await page.getByLabel("Phone number").fill("+92 300 1234567"); // written differently from checkout
  await page.getByRole("button", { name: "Find my order" }).click();
  await expect(page.getByRole("heading", { name: `Order ${orderNumber}` })).toBeVisible();
  await expect(page.getByText("We have your order")).toBeVisible();
});

test("a used-up code is refused", async ({ page }) => {
  await addToCart(page, "daisy-coaster-set");
  await page.goto("/cart");
  await page.getByLabel("Discount code").fill("HELLO10");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("The code HELLO10 has been used up.")).toBeVisible();
});

test("the server ignores prices sent by the browser, and one checkout makes one order", async () => {
  const db = anon();
  const { data: p } = await db.from("products").select("id, stock").eq("slug", "daisy-coaster-set").single();
  const order = { idempotency_key: crypto.randomUUID(), full_name: "Ali Raza", phone: "03211234567", email: "ali@example.com", address: "Flat 3, Clifton Block 5", city: "Karachi", payment_method: "cod", expected_total_paisa: 100, items: [{ product_id: p!.id, variant_id: null, quantity: 1, unit_price_paisa: 1 }] };
  expect((await db.rpc("place_order", { p_order: order })).error?.message).toBe("CART_CHANGED");
  order.expected_total_paisa = 125000;
  const all = await Promise.all(Array.from({ length: 5 }, () => db.rpc("place_order", { p_order: order })));
  expect(new Set(all.map((r) => r.data?.order_number)).size).toBe(1);
  expect((await db.from("products").select("stock").eq("id", p!.id).single()).data!.stock).toBe(p!.stock - 1);
  expect((await db.rpc("place_order", { p_order: { ...order, idempotency_key: crypto.randomUUID(), payment_method: "bank_transfer" } })).error?.message).toBe("BAD_PAYMENT_METHOD");
});

test("two people cannot buy the last piece", async ({ page, browser }) => {
  await page.goto("/product/cat-keychains");
  await page.getByLabel("Blue", { exact: true }).check({ force: true });
  await page.getByRole("button", { name: "Add to cart" }).first().click();
  await page.getByRole("link", { name: "Check out" }).click();
  await fillCheckout(page, { name: "Hina Tariq", phone: "03331234567", email: "hina@example.com" });

  const other = await (await browser.newContext()).newPage();
  await other.goto("/product/cat-keychains");
  await other.getByLabel("Blue", { exact: true }).check({ force: true });
  await other.getByRole("button", { name: "Add to cart" }).first().click();
  await other.getByRole("link", { name: "Check out" }).click();
  await fillCheckout(other, { name: "Omar Shah", phone: "03451234567", email: "omar@example.com" });
  // Both must be looking at a cart that still says "available" before either one orders
  for (const p of [page, other]) await expect(p.getByRole("button", { name: "Place order" })).toBeEnabled();
  await Promise.all([page.getByRole("button", { name: "Place order" }).click(), other.getByRole("button", { name: "Place order" }).click()]);
  const won = (p: Page) => p.getByRole("heading", { name: /Thank you/ }).waitFor({ timeout: 15000 }).then(() => 1, () => 0);
  const results = await Promise.all([won(page), won(other)]);
  expect(results[0] + results[1]).toBe(1);
  const loser = results[0] ? other : page;
  await expect(loser.getByText(/Something in your cart changed/)).toBeVisible();
  await loser.goto("/cart");
  await expect(loser.getByText("This piece has just sold out. Remove it to continue.")).toBeVisible();
});

test("newsletter and contact form are saved", async ({ page }) => {
  await page.goto("/");
  const main = page.locator("main");
  await main.getByLabel("Email address").fill("not-an-email");
  await main.getByRole("button", { name: "Subscribe" }).click();
  await expect(main.getByText("Enter a valid email address.")).toBeVisible();
  await main.getByLabel("Email address").fill("fan@example.com");
  await main.getByRole("button", { name: "Subscribe" }).click();
  await expect(main.getByText(/You are on the list/)).toBeVisible();
  await page.goto("/contact?about=a+custom+piece");
  await main.getByLabel("Your name").fill("Zara");
  await main.getByLabel("Email address").fill("zara@example.com");
  await main.getByLabel("Message").fill("Could you make a green frog?");
  await main.getByRole("button", { name: "Send message" }).click();
  await expect(main.getByText("Message sent")).toBeVisible();
  await admin.goto("/admin/messages");
  await expect(admin.getByText("Could you make a green frog?")).toBeVisible();
  await expect(admin.getByText("fan@example.com")).toBeVisible();
});

// ---------------------------------------------------------------- owner fulfils the order
test("owner finds the order, checks the receipt and moves it along", async ({ page }) => {
  await admin.goto("/admin");
  await expect(admin.getByText("1 payment receipt to check")).toBeVisible();
  await admin.goto("/admin/orders");
  await admin.getByRole("searchbox").fill("0300 1234567");
  await admin.getByRole("searchbox").press("Enter");
  await admin.getByRole("link", { name: orderNumber }).click();
  await expect(admin.getByText("TX-778899")).toBeVisible();
  const receipt = admin.getByAltText("Payment receipt");
  expect(await receipt.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBeGreaterThan(0);
  await admin.getByRole("button", { name: "Money arrived" }).click();
  await toast(admin, "Payment is now: Paid");
  await admin.getByRole("button", { name: "Confirm this order" }).click();
  await toast(admin, "Order is now: Confirmed");
  await admin.getByRole("button", { name: "Start making it" }).click();
  await toast(admin, "Order is now: In production");
  await admin.getByLabel("Add a note").fill("Using the softer pink yarn");
  await admin.getByRole("button", { name: "Add note" }).click();
  await toast(admin, "Note added");
  await admin.reload();
  await expect(admin.getByText("Using the softer pink yarn")).toBeVisible();
  await expect(admin.getByLabel("Order status")).toHaveValue("in_production");
  await page.goto(orderUrl);
  await expect(page.getByText("Being made")).toBeVisible();
  await expect(page.getByText("Payment received.")).toBeVisible();
  await expect(page.getByText("softer pink yarn")).toHaveCount(0); // internal notes stay internal
});

test("cancelling an order returns its stock", async () => {
  const db = anon();
  const stock = async () => (await db.from("products").select("stock").eq("slug", "daisy-coaster-set").single()).data!.stock;
  const before = await stock();
  await admin.goto("/admin/orders?q=Ali+Raza");
  await admin.getByRole("link", { name: /JEN-/ }).first().click();
  await admin.getByRole("button", { name: "Cancel this order" }).click();
  await admin.getByRole("dialog").getByRole("button", { name: "Cancel order" }).click();
  await toast(admin, "Order is now: Cancelled");
  await expect.poll(stock).toBe(before + 1);
});

test("overview and customers show real numbers", async () => {
  await admin.goto("/admin");
  await expect(admin.getByText("Rs 2,320").first()).toBeVisible();
  await admin.goto("/admin/customers?q=sana");
  await admin.getByRole("link", { name: "Sana Malik" }).click();
  await expect(admin.getByText("1, worth Rs 2,320")).toBeVisible();
});

test("owner approves a policy page", async ({ page }) => {
  await page.goto("/terms");
  await expect(page.getByText(/This page is a draft/)).toBeVisible();
  await admin.goto("/admin/pages");
  await admin.getByRole("button", { name: /Terms and conditions/ }).click();
  await expect(admin.getByRole("switch", { name: /Approved/ })).toBeDisabled();
  await admin.getByLabel("Text").fill("## Orders\nWe confirm each order by phone.\n\n<script>alert(1)</script>");
  await admin.getByText("Approved", { exact: true }).click();
  await admin.getByRole("button", { name: "Save page" }).click();
  await toast(admin, "Saved and approved");
  await page.reload();
  await expect(page.getByText(/This page is a draft/)).toHaveCount(0);
  await expect(page.getByText("<script>alert(1)</script>")).toBeVisible(); // shown as words, never run
});

test("a removed administrator loses access at once", async ({ browser }) => {
  await admin.goto("/admin/settings");
  await admin.getByLabel("Give someone access").fill("Helper");
  await admin.getByRole("button", { name: "Create setup code" }).click();
  const c = await admin.getByTestId("invite-code").textContent();
  const helper = await (await browser.newContext()).newPage();
  await helper.goto("/admin/setup");
  await helper.getByLabel("Setup code").fill(c!);
  await helper.getByLabel("Your name").fill("Helper Person");
  await helper.getByLabel("Email address").fill("helper@example.com");
  await helper.getByLabel("Password").fill("another long password");
  await helper.getByRole("button", { name: "Create my account" }).click();
  await expect(helper.getByRole("heading", { name: "Hello, Helper" })).toBeVisible();
  await admin.reload();
  await admin.getByRole("button", { name: "Remove", exact: true }).last().click();
  await admin.getByRole("dialog").getByRole("button", { name: "Remove access" }).click();
  await toast(admin, "Access removed");
  await helper.goto("/admin/orders");
  await expect(helper).toHaveURL(/\/admin\/login/);
});

test("nothing overflows on a phone", async ({ browser }) => {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 740 }, hasTouch: true, isMobile: true, storageState: await admin.context().storageState() });
  const p = await ctx.newPage();
  for (const path of ["/", "/shop", "/product/cat-keychains", "/cart", "/checkout", "/track", "/contact", "/faq", "/admin", "/admin/products", "/admin/products/new", "/admin/orders", "/admin/homepage", "/admin/settings", "/admin/discounts", "/admin/customers"]) {
    await p.goto(path);
    expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await p.goto("/");
  await p.getByRole("button", { name: "Open menu" }).click();
  await p.getByRole("dialog").getByRole("link", { name: "Shop" }).click();
  await expect(p).toHaveURL(/\/shop$/);
});

test("sign out ends the session", async () => {
  await admin.setViewportSize({ width: 1280, height: 900 });
  await admin.goto("/admin");
  await admin.getByRole("button", { name: "Sign out" }).click();
  await expect(admin).toHaveURL(/\/admin\/login/);
  await admin.goto("/admin/orders");
  await expect(admin).toHaveURL(/\/admin\/login/);
});
