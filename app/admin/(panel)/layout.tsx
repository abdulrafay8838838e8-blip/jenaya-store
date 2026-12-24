import { Shell } from "@/components/admin/shell";
import { ToastProvider } from "@/components/admin/toast";
import { requireAdmin } from "@/lib/auth";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const { db, admin } = await requireAdmin();
  const [pending, unread] = await Promise.all([
    db.from("orders").select("id", { count: "exact", head: true }).eq("status", "pending"),
    db.from("contact_messages").select("id", { count: "exact", head: true }).eq("is_read", false),
  ]);
  return (
    <ToastProvider>
      <Shell name={admin.full_name || admin.email} counts={{ "/admin/orders": pending.count ?? 0, "/admin/messages": unread.count ?? 0 }}>
        {children}
      </Shell>
    </ToastProvider>
  );
}
