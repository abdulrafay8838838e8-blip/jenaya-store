import type { Metadata } from "next";
import { SettingsForms } from "@/components/admin/settings-forms";
import { PageHead } from "@/components/admin/ui";
import { requireAdmin } from "@/lib/auth";
import type { PaymentMethod, Settings } from "@/lib/types";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { db, admin } = await requireAdmin();
  const [settings, methods, team] = await Promise.all([db.from("store_settings").select("*").single(), db.from("payment_methods").select("*").order("sort_order"), db.from("profiles").select("id, email, full_name, role").order("created_at")]);
  const error = settings.error ?? methods.error ?? team.error;
  if (error) throw new Error(error.message);
  return (
    <>
      <PageHead title="Settings" />
      <SettingsForms settings={settings.data as Settings} methods={methods.data as PaymentMethod[]} team={team.data!} me={admin} />
    </>
  );
}
