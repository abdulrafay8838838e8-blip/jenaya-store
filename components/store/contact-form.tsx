"use client";

import { useActionState, useState } from "react";
import { Field, Trap } from "@/components/ui/form";
import { sendMessage } from "@/lib/actions/store";

export function ContactForm({ message }: { message: string }) {
  const [state, action, pending] = useActionState(sendMessage, null);
  // Controlled, so nothing typed is lost when a field needs fixing
  const [v, setV] = useState({ name: "", email: "", phone: "", message });
  const bind = (k: keyof typeof v) => ({ name: k, value: v[k], onChange: (e: React.ChangeEvent<HTMLInputElement & HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value }) });
  const errors = state && !state.ok ? (state.fields ?? {}) : {};
  if (state?.ok)
    return (
      <div role="status" className="rounded-tile bg-mist p-8 sm:p-10">
        <h2 className="text-3xl">Message sent</h2>
        <p className="mt-3 text-lg">Thank you for writing. We will reply to {v.email}.</p>
      </div>
    );
  return (
    <form action={action} noValidate className="relative space-y-5 rounded-tile bg-cream p-6 sm:p-9">
      <Trap />
      <Field label="Your name" autoComplete="name" error={errors.name} {...bind("name")} />
      <Field label="Email address" type="email" autoComplete="email" error={errors.email} {...bind("email")} />
      <Field label="Phone number" type="tel" optional autoComplete="tel" error={errors.phone} {...bind("phone")} />
      <Field label="Message" as="textarea" rows={5} maxLength={3000} error={errors.message} {...bind("message")} />
      {state && !state.ok && <p role="alert" className="font-medium text-berry">{state.message}</p>}
      <button className="btn btn-main" disabled={pending}>{pending ? "Sending" : "Send message"}</button>
    </form>
  );
}
