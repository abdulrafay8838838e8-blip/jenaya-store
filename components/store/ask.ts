import { whatsappLink } from "@/lib/format";
import type { Settings } from "@/lib/types";

/** Where "Ask" buttons lead: WhatsApp when the owner has set a number, otherwise the contact form. */
export function askLink(settings: Pick<Settings, "whatsapp_number">, about: string) {
  return settings.whatsapp_number
    ? { href: whatsappLink(settings.whatsapp_number, `Hello Jenaya, I would like to ask about ${about}.`), external: true }
    : { href: `/contact?about=${encodeURIComponent(about)}`, external: false };
}
