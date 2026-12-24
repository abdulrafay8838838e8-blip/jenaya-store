"use client";

import { useActionState, useId } from "react";
import { Trap } from "@/components/ui/form";
import { subscribe } from "@/lib/actions/store";

export function Newsletter({ label = "Subscribe", dark }: { label?: string; dark?: boolean }) {
  const [state, action, pending] = useActionState(subscribe, null);
  const id = useId();
  if (state?.ok)
    return (
      <p role="status" className="text-lg font-semibold">
        You are on the list. We will write when something new is ready.
      </p>
    );
  return (
    <form action={action} noValidate className="relative">
      <Trap />
      <label htmlFor={id} className="mb-1.5 block font-semibold">
        Email address
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <input id={id} name="email" type="email" autoComplete="email" required className="field text-leaf" aria-invalid={state ? true : undefined} aria-describedby={state ? `${id}-e` : undefined} />
        <button className={`btn shrink-0 ${dark ? "btn-pink" : "btn-main"}`} disabled={pending}>
          {pending ? "Adding you" : label}
        </button>
      </div>
      {state && !state.ok && (
        <p id={`${id}-e`} role="alert" className={`mt-2 font-medium ${dark ? "text-pink" : "text-berry"}`}>
          {state.message}
        </p>
      )}
    </form>
  );
}
