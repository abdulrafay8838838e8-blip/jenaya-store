"use client";

import { useActionState, useState } from "react";
import { Field } from "@/components/ui/form";
import { requestReset, resetPassword } from "@/lib/actions/auth";

export function ForgotForm() {
  const [state, action, pending] = useActionState(requestReset, null);
  const [email, setEmail] = useState("");
  if (state?.ok) return <p role="status" className="rounded-2xl bg-mist px-4 py-3 font-medium">If that address has an account, a link is on its way. It works once and expires within an hour.</p>;
  return (
    <form action={action} noValidate className="space-y-5">
      <Field label="Email address" name="email" type="email" autoComplete="username" value={email} onChange={(e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setEmail(e.target.value)} error={state && !state.ok ? state.message : undefined} />
      <button className="btn btn-main w-full" disabled={pending}>{pending ? "One moment" : "Send me a link"}</button>
    </form>
  );
}

export function ResetForm() {
  const [state, action, pending] = useActionState(resetPassword, null);
  return (
    <form action={action} noValidate className="space-y-5">
      <Field label="New password" name="password" type="password" autoComplete="new-password" hint="At least 10 characters." error={state && !state.ok ? state.message : undefined} />
      <button className="btn btn-main w-full" disabled={pending}>{pending ? "Saving" : "Save new password"}</button>
    </form>
  );
}
