"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Field } from "@/components/ui/form";
import { placeOrder } from "@/lib/actions/store";
import { mediaUrl, money } from "@/lib/format";
import { EmptyCart } from "./cart-drawer";
import { type DiscountForm, Totals, discountMessage } from "./cart-lines";
import { cart, toLines, useCart, useCartReady } from "./cart-store";
import { tint } from "./picture";
import { useQuote } from "./use-quote";

type Method = { id: string; name: string; description: string };

export function Checkout({ symbol, methods, policy }: { symbol: string; methods: Method[]; policy: string }) {
  const { items, code } = useCart();
  const ready = useCartReady();
  const router = useRouter();
  const { quote, error, busy, refresh } = useQuote(items, code);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const attempt = useRef<string | null>(null); // the same key for every retry, so one checkout makes one order
  const alert = useRef<HTMLParagraphElement>(null);

  if (sending && !items.length) return <p className="py-16 text-lg">Opening your order</p>;
  if (!ready) return <div className="skeleton mt-8 h-96" aria-label="Loading checkout" />;
  if (!items.length) return <EmptyCart />;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (sending || !quote) return;
    const form = e.currentTarget;
    const f = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setSending(true);
    setMessage(null);
    setErrors({});
    attempt.current ??= crypto.randomUUID();
    const r = await placeOrder({
      idempotency_key: attempt.current,
      full_name: f.full_name,
      phone: f.phone,
      email: f.email,
      address: f.address,
      city: f.city,
      postal_code: f.postal_code,
      notes: f.notes,
      payment_method: f.payment_method ?? "",
      discount_code: code,
      expected_total_paisa: quote.total_paisa,
      items: toLines(items),
    }).catch(() => ({ ok: false as const, message: "Your connection dropped. Press the button again; you will not be charged twice.", fields: undefined, refresh: false }));
    if (r.ok) {
      cart.clear();
      router.replace(r.href);
      return;
    }
    setSending(false);
    setMessage(r.message);
    setErrors(r.fields ?? {});
    if (r.refresh) refresh();
    const firstBad = r.fields && Object.keys(r.fields)[0];
    requestAnimationFrame(() => {
      const el = firstBad ? form.querySelector<HTMLElement>(`[name="${firstBad}"]`) : alert.current;
      el?.focus();
    });
  }

  const blocked = !quote || !quote.can_checkout || (!!code && quote.discount?.state !== "applied");
  return (
    <form onSubmit={submit} noValidate className="mt-8 grid items-start gap-10 lg:grid-cols-[1fr_25rem] lg:gap-16">
      <div className="space-y-12">
        <section>
          <h2 className="mb-5 text-[1.9rem]">Your details</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Full name" name="full_name" autoComplete="name" error={errors.full_name} className="sm:col-span-2" />
            <Field label="Phone number" name="phone" type="tel" inputMode="tel" autoComplete="tel" error={errors.phone} hint="We may call to confirm your order." />
            <Field label="Email address" name="email" type="email" autoComplete="email" error={errors.email} />
          </div>
        </section>
        <section>
          <h2 className="mb-5 text-[1.9rem]">Where should it go?</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label="Complete delivery address" name="address" as="textarea" rows={3} autoComplete="street-address" error={errors.address} className="sm:col-span-2" hint="House or flat number, street, area and a nearby landmark." />
            <Field label="City" name="city" autoComplete="address-level2" error={errors.city} />
            <Field label="Postal code" name="postal_code" optional inputMode="numeric" autoComplete="postal-code" error={errors.postal_code} />
            <Field label="Notes for us" name="notes" as="textarea" rows={2} optional error={errors.notes} className="sm:col-span-2" />
          </div>
        </section>
        <fieldset>
          <legend className="mb-5 font-display text-[1.9rem]">How would you like to pay?</legend>
          {methods.length === 0 && <p>No payment method is available right now. Please message us to order.</p>}
          <div className="space-y-3">
            {methods.map((m, i) => (
              <label key={m.id} className="flex cursor-pointer gap-4 rounded-3xl bg-paper p-5 ring-[1.5px] ring-leaf/20 ring-inset has-checked:bg-mist has-checked:ring-2 has-checked:ring-leaf has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-berry">
                <input type="radio" name="payment_method" value={m.id} defaultChecked={i === 0} className="mt-1 size-5 shrink-0 accent-leaf outline-none" />
                <span>
                  <span className="block font-semibold">{m.name}</span>
                  <span className="text-moss">{m.description}</span>
                </span>
              </label>
            ))}
          </div>
          {errors.payment_method && <p className="mt-2 font-medium text-berry">{errors.payment_method}</p>}
        </fieldset>
      </div>

      <aside aria-label="Your order" className="space-y-6 rounded-tile bg-cream p-6 lg:sticky lg:top-28">
        <h2 className="text-[1.7rem]">Your order</h2>
        <ul className="space-y-4">
          {items.map((i) => {
            const line = quote?.lines.find((l) => l.product_id === i.productId && (l.variant_id ?? null) === i.variantId);
            return (
              <li key={i.key} className="flex items-center gap-3">
                <span className={`relative size-14 shrink-0 overflow-hidden rounded-xl ${tint(i.slug)}`}>
                  {i.image && <Image src={mediaUrl(i.image)} alt="" fill sizes="56px" className={i.cutout ? "object-contain p-1" : "object-cover"} />}
                </span>
                <span className="min-w-0 flex-1 leading-snug">
                  {i.quantity} x {i.name}
                  {i.variantLabel && <span className="block text-[0.95rem] text-moss">{i.variantLabel}</span>}
                </span>
                <span className="tabular-nums">{money((line?.unit_price_paisa ?? i.price) * i.quantity, symbol)}</span>
              </li>
            );
          })}
        </ul>
        <DiscountInline quote={quote} code={code} busy={busy} symbol={symbol} />
        {error ? <p role="alert" className="font-medium text-berry">{error}</p> : <Totals quote={quote} busy={busy} symbol={symbol} />}
        {quote && !quote.can_checkout && (
          <p className="font-medium text-berry">
            A piece in your cart is no longer available as chosen. <Link href="/cart" className="underline underline-offset-4">Update your cart</Link>
          </p>
        )}
        {message && (
          <p ref={alert} tabIndex={-1} role="alert" className="rounded-2xl bg-pink px-4 py-3 font-medium">
            {message}
          </p>
        )}
        <button className="btn btn-main w-full text-lg" disabled={sending || busy || blocked || !methods.length}>
          {sending ? "Placing your order" : "Place order"}
        </button>
        {policy && <p className="text-[0.95rem] whitespace-pre-line text-moss">{policy}</p>}
        <p className="text-[0.95rem] text-moss">
          By ordering you agree to our <Link href="/terms" className="underline underline-offset-4">terms</Link> and <Link href="/privacy" className="underline underline-offset-4">privacy policy</Link>.
        </p>
      </aside>
    </form>
  );
}

/** A form cannot sit inside the checkout form, so the code entry opens in place without one. */
function DiscountInline(props: React.ComponentProps<typeof DiscountForm>) {
  const [value, setValue] = useState("");
  if (props.code) return <DiscountState {...props} />;
  const apply = () => value.trim() && cart.code(value.trim().toUpperCase());
  return (
    <div>
      <label htmlFor="code" className="mb-1.5 block font-semibold">
        Discount code
      </label>
      <div className="flex gap-2">
        <input
          id="code"
          className="field uppercase"
          value={value}
          maxLength={30}
          autoComplete="off"
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
        />
        <button type="button" className="btn btn-soft" onClick={apply}>
          Apply
        </button>
      </div>
    </div>
  );
}

function DiscountState({ quote, code, busy, symbol }: React.ComponentProps<typeof DiscountForm>) {
  const d = quote?.discount?.code === code ? quote?.discount : null;
  const bad = d && d.state !== "applied";
  return (
    <div className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-2 ${bad ? "bg-pink" : "bg-mist"}`} role={bad ? "alert" : undefined}>
      <span>
        {!d || busy ? `Checking ${code}` : bad ? (discountMessage(d, symbol) ?? "") : <>Code <strong>{code}</strong> applied</>}
      </span>
      <button type="button" className="min-h-11 shrink-0 px-2 underline underline-offset-4" onClick={() => cart.code(null)}>
        Remove
      </button>
    </div>
  );
}
