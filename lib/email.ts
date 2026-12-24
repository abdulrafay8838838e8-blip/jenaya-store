import "server-only";
import { money } from "@/lib/format";
import { siteUrl } from "@/lib/env";
import type { CustomerOrder, Settings } from "@/lib/types";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Sends through Resend when it is configured. Never throws: an order must not fail because an email did. */
export async function sendOrderEmails(order: CustomerOrder, token: string, settings: Settings) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from || !order.delivery) return;
  const m = (p: number) => money(p, settings.currency_symbol);
  const link = `${siteUrl}/order/${order.order_number}?t=${token}`;
  const rows = order.items
    .map(
      (i) =>
        `<tr><td style="padding:6px 0">${i.quantity} x ${esc(i.name)}${i.variant_label ? ` (${esc(i.variant_label)})` : ""}</td><td style="padding:6px 0;text-align:right">${m(i.line_total_paisa)}</td></tr>`,
    )
    .join("");
  const layout = (heading: string, body: string) =>
    `<div style="font-family:Georgia,serif;max-width:520px;margin:auto;padding:28px;background:#FCF9F0;color:#33452F"><h1 style="font-weight:normal;font-size:26px">${heading}</h1><div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6">${body}<table style="width:100%;border-collapse:collapse;margin:16px 0">${rows}<tr><td style="padding:10px 0;border-top:1px solid #A9BE94"><b>Total</b></td><td style="padding:10px 0;border-top:1px solid #A9BE94;text-align:right"><b>${m(order.total_paisa)}</b></td></tr></table></div></div>`;
  const send = (to: string, subject: string, html: string) =>
    fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject, html, ...(settings.contact_email && { reply_to: settings.contact_email }) }),
      signal: AbortSignal.timeout(8000),
    }).then(async (r) => {
      if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
    });
  const name = esc(settings.brand_name);
  const jobs = [
    send(
      order.delivery.email,
      `We have your order ${order.order_number}`,
      layout(
        `Thank you, ${esc(order.first_name)}`,
        `<p>${name} has your order <b>${order.order_number}</b>.</p><p>${order.payment.is_manual ? "Please pay using the details on your order page, then upload your receipt there." : esc(`Payment: ${order.payment.name}.`)}</p><p><a href="${link}" style="color:#33452F">Open your order</a></p>`,
      ),
    ),
  ];
  if (settings.contact_email)
    jobs.push(
      send(
        settings.contact_email,
        `New order ${order.order_number}`,
        layout("A new order", `<p>${esc(order.delivery.name)}, ${esc(order.delivery.phone)}, ${esc(order.delivery.city)}. Payment: ${esc(order.payment.name)}.</p><p><a href="${siteUrl}/admin/orders" style="color:#33452F">Open the dashboard</a></p>`),
      ),
    );
  for (const r of await Promise.allSettled(jobs)) if (r.status === "rejected") console.error(`Email for order ${order.order_number} was not sent:`, r.reason);
}
