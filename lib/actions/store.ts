"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { STORE_TAG, getSettings } from "@/lib/data";
import { sendOrderEmails } from "@/lib/email";
import { errorCode, explain } from "@/lib/errors";
import { publicClient } from "@/lib/supabase/public";
import type { CustomerOrder, Quote, Result } from "@/lib/types";
import { type CheckoutInput, cartItems, checkout, contact, emailOnly, fieldErrors, proofTypes } from "@/lib/validate";

const down = "We could not reach the shop just now. Check your connection and try again.";

export async function quoteCart(items: unknown, code: string | null): Promise<Result<Quote>> {
  const parsed = cartItems.safeParse(items);
  if (!parsed.success) return { ok: false, message: "Your cart could not be read. Please remove the last item and add it again." };
  try {
    const { data, error } = await publicClient().rpc("quote_cart", { p_items: parsed.data, p_code: code?.slice(0, 30) ?? null });
    if (error) return { ok: false, message: explain(error, down) };
    return { ok: true, data: data as Quote };
  } catch {
    return { ok: false, message: down };
  }
}

export type PlaceResult = { ok: true; href: string } | { ok: false; message: string; fields?: Record<string, string>; refresh?: boolean };

export async function placeOrder(input: CheckoutInput): Promise<PlaceResult> {
  const parsed = checkout.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Check the highlighted details.", fields: fieldErrors(parsed.error) };
  try {
    const db = publicClient();
    const { data, error } = await db.rpc("place_order", { p_order: parsed.data });
    if (error) {
      const code = errorCode(error);
      const field: Record<string, string> = { BAD_NAME: "full_name", BAD_PHONE: "phone", BAD_EMAIL: "email", BAD_ADDRESS: "address", BAD_CITY: "city", BAD_POSTAL: "postal_code", BAD_PAYMENT_METHOD: "payment_method" };
      const message = explain(error, down);
      return {
        ok: false,
        message,
        fields: code && field[code] ? { [field[code]]: message } : undefined,
        refresh: code === "CART_CHANGED" || code === "DISCOUNT_INVALID",
      };
    }
    const placed = data as { order_number: string; access_token: string; duplicate: boolean };
    updateTag(STORE_TAG); // stock has changed
    if (!placed.duplicate)
      after(async () => {
        const [{ data: order }, settings] = await Promise.all([
          db.rpc("get_order", { p_number: placed.order_number, p_token: placed.access_token }),
          getSettings(),
        ]);
        if (order) await sendOrderEmails(order as CustomerOrder, placed.access_token, settings);
      });
    return { ok: true, href: `/order/${placed.order_number}?t=${placed.access_token}` };
  } catch {
    return { ok: false, message: down };
  }
}

export async function trackOrder(number: string, phone: string): Promise<Result<CustomerOrder>> {
  const n = String(number).trim().toUpperCase();
  if (!n || !String(phone).trim()) return { ok: false, message: "Enter both your order number and your phone number." };
  try {
    const { data, error } = await publicClient().rpc("track_order", { p_number: n.slice(0, 20), p_phone: String(phone).slice(0, 30) });
    if (error) return { ok: false, message: explain(error, down) };
    if (!data) return { ok: false, message: "No order matches that number and phone. Check both and try again. The order number starts with JEN-." };
    return { ok: true, data: data as CustomerOrder };
  } catch {
    return { ok: false, message: down };
  }
}

const proofRequest = z.object({ token: z.uuid(), type: z.string().refine((t) => t in proofTypes) });

/** Step 1 of a receipt upload: a one-time address, inside this order's own private folder. */
export async function startProofUpload(token: string, type: string): Promise<Result<{ path: string; url: string }>> {
  const parsed = proofRequest.safeParse({ token, type });
  if (!parsed.success) return { ok: false, message: "Upload a JPG, PNG, WebP or PDF file." };
  const path = `${parsed.data.token}/${crypto.randomUUID()}.${proofTypes[parsed.data.type]}`;
  const { data, error } = await publicClient().storage.from("payment-proofs").createSignedUploadUrl(path);
  if (error) return { ok: false, message: "This order cannot take another receipt. Message us and we will help." };
  return { ok: true, data: { path, url: data.signedUrl } };
}

/** Step 2: attach the uploaded file to the order for an administrator to check. */
export async function finishProofUpload(number: string, token: string, reference: string, path: string): Promise<Result> {
  if (!z.uuid().safeParse(token).success) return { ok: false, message: "We could not find that order." };
  const { error } = await publicClient().rpc("submit_payment_proof", {
    p_number: String(number).slice(0, 20),
    p_token: token,
    p_reference: String(reference).slice(0, 100),
    p_path: String(path).slice(0, 200),
  });
  return error ? { ok: false, message: explain(error) } : { ok: true, data: undefined };
}

export async function subscribe(_: Result | null, form: FormData): Promise<Result> {
  if (form.get("website")) return { ok: true, data: undefined }; // a field people never see; only bots fill it in
  const parsed = emailOnly.safeParse(form.get("email"));
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };
  try {
    const { error } = await publicClient().rpc("subscribe_newsletter", { p_email: parsed.data });
    return error ? { ok: false, message: explain(error, down) } : { ok: true, data: undefined };
  } catch {
    return { ok: false, message: down };
  }
}

export async function sendMessage(_: Result | null, form: FormData): Promise<Result> {
  if (form.get("website")) return { ok: true, data: undefined };
  const parsed = contact.safeParse(Object.fromEntries(["name", "email", "phone", "message"].map((k) => [k, form.get(k) ?? ""])));
  if (!parsed.success) return { ok: false, message: "Check the highlighted details.", fields: fieldErrors(parsed.error) };
  const v = parsed.data;
  try {
    const { error } = await publicClient().rpc("send_contact_message", { p_name: v.name, p_email: v.email, p_phone: v.phone, p_message: v.message });
    return error ? { ok: false, message: explain(error, down) } : { ok: true, data: undefined };
  } catch {
    return { ok: false, message: down };
  }
}
