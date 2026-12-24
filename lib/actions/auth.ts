"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { siteUrl } from "@/lib/env";
import { explain } from "@/lib/errors";
import { publicClient } from "@/lib/supabase/public";
import { sessionClient } from "@/lib/supabase/server";
import type { Result } from "@/lib/types";

const credentials = z.object({ email: z.string().trim().pipe(z.email()), password: z.string().min(1).max(200) });

export async function signIn(_: Result | null, form: FormData): Promise<Result> {
  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { ok: false, message: "Enter your email address and password." };
  const db = await sessionClient();
  const { data, error } = await db.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.status === 429) return { ok: false, message: "Too many attempts. Wait a few minutes, then try again." };
    if (!error.status || error.status >= 500) return { ok: false, message: "The sign-in service did not answer. Try again in a moment." };
    return { ok: false, message: "That email and password do not match." };
  }
  const { data: profile } = await db.from("profiles").select("id").eq("id", data.user.id).maybeSingle();
  if (!profile) {
    await db.auth.signOut();
    return { ok: false, message: "That email and password do not match." }; // same words, so accounts cannot be probed
  }
  const next = String(form.get("next") ?? "");
  redirect(/^\/admin(\/[\w/-]*)?$/.test(next) ? next : "/admin");
}

export async function signOut() {
  const db = await sessionClient();
  await db.auth.signOut();
  redirect("/admin/login");
}

const setup = credentials.extend({
  name: z.string().trim().min(2, "Enter your name.").max(100),
  password: z.string().min(10, "Use at least 10 characters.").max(72, "Use at most 72 characters."),
  code: z.string().trim().min(1, "Enter the setup code you were given."),
});

/** Turns a one-time setup code into an administrator account. Without a valid code nothing is created. */
export async function acceptInvite(_: Result | null, form: FormData): Promise<Result> {
  const parsed = setup.safeParse(Object.fromEntries(["name", "email", "password", "code"].map((k) => [k, form.get(k) ?? ""])));
  if (!parsed.success) {
    const fields: Record<string, string> = {};
    for (const i of parsed.error.issues) fields[String(i.path[0])] ??= i.path[0] === "email" ? "Enter a valid email address." : i.message;
    return { ok: false, message: "Check the highlighted details.", fields };
  }
  const v = parsed.data;
  const { data: valid, error: checkError } = await publicClient().rpc("check_admin_invite", { p_code: v.code });
  if (checkError) return { ok: false, message: explain(checkError) };
  if (!valid) return { ok: false, message: "Check the highlighted details.", fields: { code: "That setup code is wrong, already used or expired." } };

  const db = await sessionClient();
  const { error: signUpError } = await db.auth.signUp({ email: v.email, password: v.password });
  if (signUpError && signUpError.code !== "user_already_exists") {
    console.error("Admin sign-up failed:", signUpError.code, signUpError.message);
    if (signUpError.code === "weak_password") return { ok: false, message: "Check the highlighted details.", fields: { password: "Choose a stronger password." } };
    if (signUpError.code?.startsWith("email_address") || signUpError.code === "over_email_send_rate_limit" || signUpError.status === 500)
      return { ok: false, message: 'Supabase could not send its confirmation email. In Supabase, open Authentication, Sign In / Providers, Email, and turn off "Confirm email". Then try again with the same code.' };
    return { ok: false, message: "The account could not be created. Try again in a moment." };
  }
  const { error } = await publicClient().rpc("accept_admin_invite", { p_email: v.email, p_password: v.password, p_code: v.code, p_name: v.name });
  if (error) return { ok: false, message: explain(error) };
  const { error: signInError } = await db.auth.signInWithPassword({ email: v.email, password: v.password });
  redirect(signInError ? "/admin/login" : "/admin");
}

export async function changePassword(_: Result | null, form: FormData): Promise<Result> {
  const password = String(form.get("password") ?? "");
  if (password.length < 10 || password.length > 72) return { ok: false, message: "Use between 10 and 72 characters." };
  const db = await sessionClient();
  const { error } = await db.auth.updateUser({ password });
  if (error) return { ok: false, message: error.code === "same_password" ? "Choose a password you are not using now." : "The password could not be changed. Sign out, sign in again, then retry." };
  return { ok: true, data: undefined };
}

export async function requestReset(_: Result | null, form: FormData): Promise<Result> {
  const parsed = z.string().trim().pipe(z.email()).safeParse(form.get("email"));
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };
  const db = await sessionClient();
  const { error } = await db.auth.resetPasswordForEmail(parsed.data, { redirectTo: `${siteUrl}/admin/reset/callback` });
  if (error) {
    console.error("Password reset email failed:", error.code, error.message);
    // Supabase stays silent about unknown addresses, so these messages do not reveal who has an account
    return { ok: false, message: error.status === 429 ? "A link was sent recently. Wait a few minutes, then try again." : "The email could not be sent. The shop's email service may not be set up yet." };
  }
  return { ok: true, data: undefined };
}

export async function resetPassword(_: Result | null, form: FormData): Promise<Result> {
  const changed = await changePassword(null, form);
  if (!changed.ok) return changed;
  redirect("/admin");
}
