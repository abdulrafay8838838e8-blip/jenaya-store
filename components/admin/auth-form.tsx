"use client";

import { useActionState, useState } from "react";
import { Field } from "@/components/ui/form";
import { acceptInvite, signIn } from "@/lib/actions/auth";

export function AuthForm({ mode, next }: { mode: "login" | "setup"; next: string }) {
  const setup = mode === "setup";
  const [state, action, pending] = useActionState(setup ? acceptInvite : signIn, null);
  const [v, setV] = useState({ code: "", name: "", email: "" });
  const bind = (k: keyof typeof v) => ({ name: k, value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }) });
  const errors = state && !state.ok ? (state.fields ?? {}) : {};
  return (
    <form action={action} noValidate className="space-y-5">
      <input type="hidden" name="next" value={next} />
      {setup && <Field label="Setup code" autoComplete="off" spellCheck={false} error={errors.code} {...bind("code")} />}
      {setup && <Field label="Your name" autoComplete="name" error={errors.name} {...bind("name")} />}
      <Field label="Email address" type="email" autoComplete="username" error={errors.email} {...bind("email")} />
      <Field label="Password" name="password" type="password" autoComplete={setup ? "new-password" : "current-password"} error={errors.password} hint={setup ? "At least 10 characters. Three or four unrelated words work well." : undefined} />
      {state && !state.ok && <p role="alert" className="rounded-2xl bg-pink px-4 py-3 font-medium">{state.message}</p>}
      <button className="btn btn-main w-full" disabled={pending}>{pending ? "One moment" : setup ? "Create my account" : "Sign in"}</button>
    </form>
  );
}
