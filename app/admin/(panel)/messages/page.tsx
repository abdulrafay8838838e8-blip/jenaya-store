import type { Metadata } from "next";
import { Messages } from "@/components/admin/messages";
import { requireAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Messages" };

export default async function Page() {
  const { db } = await requireAdmin();
  const [messages, subscribers] = await Promise.all([db.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200), db.from("newsletter_subscribers").select("*").order("created_at", { ascending: false }).limit(2000)]);
  if (messages.error || subscribers.error) throw new Error((messages.error ?? subscribers.error)!.message);
  return <Messages messages={messages.data!} subscribers={subscribers.data!} />;
}
