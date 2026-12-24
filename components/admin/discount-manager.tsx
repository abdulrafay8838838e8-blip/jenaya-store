"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { deleteDiscount, saveDiscount } from "@/lib/actions/admin";
import { day, money } from "@/lib/format";
import { Confirm, Input, MoneyInput, Select, Switch } from "./controls";
import { useSave, useToast } from "./toast";
import { Empty, PageHead, Panel, Pill, td, th } from "./ui";

type Code = { id: string; code: string; kind: "percentage" | "fixed"; value: number; min_order_paisa: number; usage_limit: number | null; used_count: number; expires_at: string | null; is_active: boolean };

/** The last day a code works, in Pakistan time. It stops at the end of that day. */
const toDay = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - 1000).toLocaleDateString("en-CA", { timeZone: "Asia/Karachi" }) : "");
const endOf = (d: string) => new Date(new Date(`${d}T00:00:00+05:00`).getTime() + 86_400_000).toISOString();

function Editor({ row, symbol, onDone }: { row: Code | null; symbol: string; onDone: () => void }) {
  const { save, saving } = useSave();
  const toast = useToast();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [v, setV] = useState({ code: row?.code ?? "", kind: row?.kind ?? ("percentage" as Code["kind"]), percent: row?.kind === "percentage" ? String(row.value) : "", limit: row?.usage_limit ? String(row.usage_limit) : "", until: toDay(row?.expires_at ?? null), is_active: row?.is_active ?? true });
  const [fixed, setFixed] = useState<number | null | undefined>(row?.kind === "fixed" ? row.value : null);
  const [min, setMin] = useState<number | null | undefined>(row?.min_order_paisa || null);
  return (
    <form
      className="space-y-5 overflow-y-auto p-7 sm:p-9"
      onSubmit={(e) => {
        e.preventDefault();
        if (fixed === undefined || min === undefined) return toast(false, "Check the amounts. Use rupees, for example 500.");
        save(() => saveDiscount({ id: row?.id ?? null, code: v.code, kind: v.kind, value: v.kind === "percentage" ? Number(v.percent || 0) : (fixed ?? 0), min_order_paisa: min ?? 0, usage_limit: v.limit ? Number(v.limit) : null, expires_at: v.until ? endOf(v.until) : null, is_active: v.is_active }), row ? "Discount saved" : "Discount created", onDone, setErrors);
      }}
    >
      <h2 className="pr-10 text-3xl">{row ? "Edit discount" : "Create a discount"}</h2>
      <Input label="Code" value={v.code} error={errors.code} hint="What customers type at checkout." maxLength={30} autoCapitalize="characters" onChange={(code) => setV((p) => ({ ...p, code: code.toUpperCase().replace(/\s/g, "") }))} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Type" value={v.kind} onChange={(kind) => setV((p) => ({ ...p, kind: kind as Code["kind"] }))}><option value="percentage">Percentage off</option><option value="fixed">Amount off</option></Select>
        {v.kind === "percentage" ? <Input label="Percent off" type="number" min={1} max={100} inputMode="numeric" value={v.percent} error={errors.value} onChange={(percent) => setV((p) => ({ ...p, percent }))} /> : <MoneyInput label="Amount off" prefix={symbol} value={fixed ?? null} error={errors.value} onValue={setFixed} />}
        <MoneyInput label="Smallest order (optional)" prefix={symbol} value={min ?? null} onValue={setMin} />
        <Input label="How many times it can be used" type="number" min={1} inputMode="numeric" placeholder="No limit" value={v.limit} error={errors.usage_limit} onChange={(limit) => setV((p) => ({ ...p, limit }))} />
        <Input label="Last day (optional)" type="date" value={v.until} error={errors.expires_at} onChange={(until) => setV((p) => ({ ...p, until }))} />
      </div>
      <Switch label="Switched on" checked={v.is_active} onChange={(is_active) => setV((p) => ({ ...p, is_active }))} />
      <button className="btn btn-main" disabled={saving}>{saving ? "Saving" : "Save discount"}</button>
    </form>
  );
}

export function DiscountManager({ codes, symbol, now }: { codes: Code[]; symbol: string; now: string }) {
  const { save, saving } = useSave();
  const [edit, setEdit] = useState<Code | "new" | null>(null);
  const state = (c: Code) => (!c.is_active ? ["Off", "bg-leaf/10"] : c.expires_at && c.expires_at <= now ? ["Expired", "bg-leaf/10"] : c.usage_limit && c.used_count >= c.usage_limit ? ["Used up", "bg-leaf/10"] : ["Working", "bg-sage"]);
  const icon = "grid size-10 place-items-center rounded-lg hover:bg-mist";
  return (
    <>
      <PageHead title="Discounts" note="Every code is checked again on the server when an order is placed."><button type="button" className="btn btn-main" onClick={() => setEdit("new")}>Create a discount</button></PageHead>
      <Panel flush>
        {codes.length === 0 ? <Empty title="No discount codes yet">Create one for a launch, a holiday or a thank-you.</Empty> : (
          <div className="overflow-x-auto"><table className="w-full">
            <thead className="border-b border-leaf/10"><tr><th className={th}>Code</th><th className={th}>Discount</th><th className={th}>Smallest order</th><th className={th}>Used</th><th className={th}>Last day</th><th className={th}>Status</th><th className={th}><span className="sr-only">Actions</span></th></tr></thead>
            <tbody className={`divide-y divide-leaf/10 ${saving ? "opacity-60" : ""}`}>
              {codes.map((c) => {
                const [label, tone] = state(c);
                return (
                  <tr key={c.id}>
                    <td className={`${td} font-semibold`}>{c.code}</td>
                    <td className={td}>{c.kind === "percentage" ? `${c.value}% off` : `${money(c.value, symbol)} off`}</td>
                    <td className={td}>{c.min_order_paisa ? money(c.min_order_paisa, symbol) : "Any"}</td>
                    <td className={`${td} whitespace-nowrap`}>{c.used_count}{c.usage_limit && ` of ${c.usage_limit}`}</td>
                    <td className={`${td} whitespace-nowrap`}>{c.expires_at ? day(new Date(new Date(c.expires_at).getTime() - 1000).toISOString()) : "No end"}</td>
                    <td className={td}><Pill tone={tone}>{label}</Pill></td>
                    <td className={td}><span className="flex justify-end"><button type="button" className={icon} aria-label={`Edit ${c.code}`} title="Edit" onClick={() => setEdit(c)}><Pencil aria-hidden className="size-4" /></button><Confirm trigger={<Trash2 aria-hidden className="size-4" />} label={`Delete ${c.code}`} className={`${icon} text-berry`} title={`Delete ${c.code}?`} body="Nobody will be able to use this code again. Orders that already used it keep their discount." action="Delete code" onConfirm={() => save(() => deleteDiscount(c.id), `${c.code} was deleted`)} /></span></td>
                  </tr>
                );
              })}
            </tbody>
          </table></div>
        )}
      </Panel>
      <Dialog open={!!edit} onClose={() => setEdit(null)} label="Discount"><Editor key={edit === "new" ? "new" : edit?.id} row={edit === "new" ? null : edit} symbol={symbol} onDone={() => setEdit(null)} /></Dialog>
    </>
  );
}
