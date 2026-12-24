"use client";

import { useId, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { fromPaisa, toPaisa } from "@/lib/format";

export function Switch({ label, note, checked, onChange, disabled, hideLabel }: { label: string; note?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean; hideLabel?: boolean }) {
  return (
    <label className={`flex cursor-pointer items-start gap-3 ${disabled ? "opacity-60" : ""}`}>
      <input type="checkbox" role="switch" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-leaf/25 transition-colors peer-checked:bg-[#5f7f4a] peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-berry after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:after:translate-x-5" />
      <span className={hideLabel ? "sr-only" : ""}>
        <span className="font-semibold">{label}</span>
        {note && <span className="block text-[0.95rem] text-moss">{note}</span>}
      </span>
    </label>
  );
}

export function Input({ label, hint, error, value, onChange, as, className = "", prefix, ...rest }: { label: string; hint?: React.ReactNode; error?: string; value: string; onChange: (v: string) => void; as?: "textarea"; className?: string; prefix?: string } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "onChange" | "value" | "prefix"> & { rows?: number }) {
  const id = useId();
  const shared = { id, value, "aria-invalid": error ? true : undefined, "aria-describedby": error || hint ? `${id}-d` : undefined } as const;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-semibold">{label}</label>
      {as ? (
        <textarea {...shared} {...(rest as object)} className="field rounded-xl" onChange={(e) => onChange(e.target.value)} />
      ) : (
        <div className="relative">
          {prefix && <span aria-hidden className="absolute top-1/2 left-4 -translate-y-1/2 text-moss">{prefix}</span>}
          <input {...shared} {...rest} className={`field rounded-xl ${prefix ? "pl-12" : ""}`} onChange={(e) => onChange(e.target.value)} />
        </div>
      )}
      {(error || hint) && <p id={`${id}-d`} className={`mt-1 text-[0.95rem] ${error ? "font-medium text-berry" : "text-moss"}`}>{error || hint}</p>}
    </div>
  );
}

/** Rupees on screen, paisa in the data. Reports null while empty and undefined while unreadable. */
export function MoneyInput({ value, onValue, ...rest }: { value: number | null; onValue: (paisa: number | null | undefined) => void } & Omit<React.ComponentProps<typeof Input>, "value" | "onChange">) {
  const [text, setText] = useState(fromPaisa(value));
  const bad = text.trim() !== "" && toPaisa(text) === null;
  return (
    <Input
      {...rest}
      inputMode="decimal"
      value={text}
      error={bad ? "Enter an amount in rupees, for example 1250." : rest.error}
      onChange={(t) => {
        setText(t);
        onValue(t.trim() === "" ? null : (toPaisa(t) ?? undefined));
      }}
    />
  );
}

export function Select({ label, value, onChange, children, className = "", hideLabel }: { label: string; value: string; onChange: (v: string) => void; children: React.ReactNode; className?: string; hideLabel?: boolean }) {
  const id = useId();
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? "sr-only" : "mb-1 block font-semibold"}>{label}</label>
      <select id={id} className="field rounded-xl" value={value} onChange={(e) => onChange(e.target.value)}>{children}</select>
    </div>
  );
}

export function Confirm({ trigger, title, body, action, onConfirm, className = "btn btn-small btn-soft text-berry", label }: { trigger: React.ReactNode; title: string; body: string; action: string; onConfirm: () => void; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={className} aria-label={label} title={label} onClick={() => setOpen(true)}>{trigger}</button>
      <Dialog open={open} onClose={() => setOpen(false)} label={title}>
        <div className="max-w-lg p-7 sm:p-9">
          <h2 className="pr-10 text-3xl">{title}</h2>
          <p className="mt-3">{body}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <button type="button" className="btn bg-berry text-ivory hover:bg-[#87294a]" onClick={() => { setOpen(false); onConfirm(); }}>{action}</button>
            <button type="button" className="btn btn-soft" onClick={() => setOpen(false)}>Keep it</button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
