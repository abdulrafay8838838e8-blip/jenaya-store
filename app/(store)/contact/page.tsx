import type { Metadata } from "next";
import { ContactForm } from "@/components/store/contact-form";
import { getSettings } from "@/lib/data";
import { whatsappLink } from "@/lib/format";

export const metadata: Metadata = { title: "Contact", description: "Ask about a piece, a custom idea or an order." };

export default async function Page({ searchParams }: { searchParams: Promise<{ about?: string | string[] }> }) {
  const [settings, { about }] = await Promise.all([getSettings(), searchParams]);
  const topic = (Array.isArray(about) ? about[0] : about)?.slice(0, 120);
  return (
    <div className="wrap grid gap-12 pt-10 lg:grid-cols-[1fr_1.15fr] lg:gap-20 lg:pt-16">
      <div>
        <h1>Say hello</h1>
        <p className="mt-4 max-w-md text-lg text-moss">Ask about a piece, tell us about something you would like made, or get help with an order.</p>
        <ul className="mt-8 space-y-3 text-lg">
          {settings.whatsapp_number && <li><a className="link" href={whatsappLink(settings.whatsapp_number)} target="_blank" rel="noreferrer">WhatsApp {settings.whatsapp_number}</a></li>}
          {settings.contact_email && <li><a className="link" href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></li>}
          {settings.instagram_url && <li><a className="link" href={settings.instagram_url} target="_blank" rel="noreferrer">Message us on Instagram</a></li>}
          {settings.business_address && <li className="whitespace-pre-line">{settings.business_address}</li>}
        </ul>
      </div>
      <ContactForm message={topic ? `Hello, I would like to ask about ${topic}. ` : ""} />
    </div>
  );
}
