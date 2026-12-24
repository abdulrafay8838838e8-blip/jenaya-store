"use client";

import { CircleAlert, CircleCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useRef, useState, useTransition } from "react";
import type { Result } from "@/lib/types";

type Toast = { id: number; ok: boolean; text: string };
const Ctx = createContext<(ok: boolean, text: string) => void>(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [list, setList] = useState<Toast[]>([]);
  const n = useRef(0);
  const push = useCallback((ok: boolean, text: string) => {
    const id = ++n.current;
    setList((l) => [...l.slice(-2), { id, ok, text }]);
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), ok ? 3500 : 7000);
  }, []);
  return (
    <Ctx value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-5 z-[60] flex flex-col items-center gap-2 sm:left-auto sm:items-end">
        {list.map((t) => (
          <p key={t.id} role={t.ok ? "status" : "alert"} className={`pop-in flex max-w-md items-start gap-2.5 rounded-2xl px-4 py-3 font-medium shadow-lift ${t.ok ? "bg-leaf text-ivory" : "bg-pink text-leaf ring-1 ring-berry"}`}>
            {t.ok ? <CircleCheck aria-hidden className="mt-0.5 size-5 shrink-0 text-sage" /> : <CircleAlert aria-hidden className="mt-0.5 size-5 shrink-0 text-berry" />}
            {t.text}
          </p>
        ))}
      </div>
    </Ctx>
  );
}

/** Runs a save, shows what happened, and reports whether it worked. */
export function useSave() {
  const toast = useToast();
  const router = useRouter();
  const [saving, start] = useTransition();
  const save = useCallback(
    <T,>(job: () => Promise<Result<T>>, done: string, after?: (data: T) => void, failed?: (fields: Record<string, string>) => void) =>
      start(async () => {
        const r = await job().catch(() => ({ ok: false as const, message: "Your connection dropped. Nothing was saved. Try again.", fields: undefined }));
        toast(r.ok, r.ok ? done : r.message);
        if (r.ok) {
          after?.(r.data);
          router.refresh();
        } else failed?.(r.fields ?? {});
      }),
    [toast, router],
  );
  return { save, saving };
}
