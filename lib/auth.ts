import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { sessionClient } from "@/lib/supabase/server";

export type Admin = { id: string; email: string; full_name: string | null; role: "owner" | "admin" };

/** Who is signed in, checked with the auth server and the database on every request. */
export const currentAdmin = cache(async () => {
  const db = await sessionClient();
  const { data } = await db.auth.getUser();
  if (!data.user) return { db, admin: null, signedIn: false };
  const { data: profile } = await db.from("profiles").select("id, email, full_name, role").eq("id", data.user.id).maybeSingle();
  return { db, admin: profile as Admin | null, signedIn: true };
});

/** Guards admin pages. The database enforces the same rule again through Row Level Security. */
export async function requireAdmin() {
  const { db, admin } = await currentAdmin();
  if (!admin) redirect("/admin/login");
  return { db, admin };
}
