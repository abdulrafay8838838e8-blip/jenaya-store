"use client";

import { useActionState, useState } from "react";
import { inviteAdmin, removeAdmin, savePaymentMethod, saveSettings } from "@/lib/actions/admin";
import { changePassword } from "@/lib/actions/auth";
import type { PaymentMethod, Settings } from "@/lib/types";
import { Confirm, Input, MoneyInput, Switch } from "./controls";
import { useSave, useToast } from "./toast";
import { Panel, Pill } from "./ui";
import { SingleImage } from "./upload";

type Patch = Parameters<typeof saveSettings>[0];

function useGroup(initial: Patch, done: string) {
  const { save, saving } = useSave();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [v, setV] = useState(initial);
  const bind = (k: keyof Patch) => ({ value: String(v[k] ?? ""), onChange: (x: string) => setV((p) => ({ ...p, [k]: x })), error: errors[k] });
  const submit = (e: React.FormEvent) => { e.preventDefault(); save(() => saveSettings(v), done, () => setErrors({}), setErrors); };
  return { v, setV, bind, submit, button: <button className="btn btn-main" disabled={saving}>{saving ? "Saving" : "Save"}</button>, errors };
}

function Brand({ s }: { s: Settings }) {
  const g = useGroup({ brand_name: s.brand_name, logo_path: s.logo_path, contact_email: s.contact_email, whatsapp_number: s.whatsapp_number, instagram_url: s.instagram_url, business_address: s.business_address }, "Shop details saved");
  return (
    <form onSubmit={g.submit} className="space-y-4" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input label="Brand name" maxLength={60} {...g.bind("brand_name")} />
        <Input label="Contact email" type="email" hint="Shown on the site. New order emails go here too." {...g.bind("contact_email")} />
        <Input label="WhatsApp number" type="tel" placeholder="+92 300 1234567" {...g.bind("whatsapp_number")} />
        <Input label="Instagram link" type="url" {...g.bind("instagram_url")} />
        <Input label="Business address" as="textarea" rows={3} className="sm:col-span-2" hint="Leave empty if you do not want it on the site." {...g.bind("business_address")} />
      </div>
      <SingleImage folder="brand" label="Your own logo" contain path={g.v.logo_path ?? null} onChange={(p) => g.setV((x) => ({ ...x, logo_path: p }))} />
      <p className="text-[0.95rem] text-moss">Without a file here, the site uses the Jenaya crochet hook logo.</p>
      {g.button}
    </form>
  );
}

function Delivery({ s }: { s: Settings }) {
  const toast = useToast();
  const { save, saving } = useSave();
  const [fee, setFee] = useState<number | null | undefined>(s.shipping_paisa);
  const [free, setFree] = useState<number | null | undefined>(s.free_shipping_threshold_paisa);
  const [v, setV] = useState({ currency_code: s.currency_code, currency_symbol: s.currency_symbol, order_policy: s.order_policy, low: String(s.low_stock_threshold) });
  const [errors, setErrors] = useState<Record<string, string>>({});
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (fee === undefined || free === undefined) return toast(false, "Check the amounts. Use rupees, for example 250.");
        save(() => saveSettings({ shipping_paisa: fee ?? 0, free_shipping_threshold_paisa: free, shipping_confirmed: true, currency_code: v.currency_code, currency_symbol: v.currency_symbol, order_policy: v.order_policy, low_stock_threshold: v.low === "" ? Number.NaN : Number(v.low) }), "Delivery and order settings saved", () => setErrors({}), setErrors);
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <MoneyInput label="Delivery charge" prefix={s.currency_symbol} value={fee ?? null} onValue={setFee} hint="Enter 0 to deliver every order for free." />
        <MoneyInput label="Free delivery from (optional)" prefix={s.currency_symbol} value={free ?? null} onValue={setFree} hint="Orders of this value or more ship free." />
        <Input label="Shown before prices" value={v.currency_symbol} maxLength={5} error={errors.currency_symbol} onChange={(currency_symbol) => setV((p) => ({ ...p, currency_symbol }))} />
        <Input label="Currency code" value={v.currency_code} maxLength={3} error={errors.currency_code} onChange={(currency_code) => setV((p) => ({ ...p, currency_code }))} />
        <Input label="Low stock warning at" type="number" min={0} value={v.low} error={errors.low_stock_threshold} onChange={(low) => setV((p) => ({ ...p, low }))} hint="Pieces with this many or fewer appear on your overview." />
      </div>
      <Input label="Order policy" as="textarea" rows={3} maxLength={600} value={v.order_policy} onChange={(order_policy) => setV((p) => ({ ...p, order_policy }))} hint="A short note shown under the order button at checkout." />
      <button className="btn btn-main" disabled={saving}>{saving ? "Saving" : "Save"}</button>
    </form>
  );
}

function Method({ m }: { m: PaymentMethod }) {
  const { save, saving } = useSave();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [v, setV] = useState(m);
  const bind = (k: "name" | "description" | "instructions" | "account_title" | "account_number") => ({ value: v[k], onChange: (x: string) => setV((p) => ({ ...p, [k]: x })), error: errors[k] });
  return (
    <li className="py-4 first:pt-1 last:pb-0">
      <div className="flex items-center justify-between gap-3">
        <span><span className="font-semibold">{m.name}</span> <Pill tone={m.is_enabled ? "bg-sage" : "bg-leaf/10"}>{m.is_enabled ? "On" : "Off"}</Pill>{m.is_manual && !m.account_number && <span className="block text-[0.95rem] text-moss">Needs your account number</span>}</span>
        <button type="button" className="btn btn-small btn-soft" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Edit"}<span className="sr-only"> {m.name}</span></button>
      </div>
      {open && (
        <form noValidate className="mt-4 space-y-4 rounded-xl bg-[#f7f5ec] p-4" onSubmit={(e) => { e.preventDefault(); save(() => savePaymentMethod({ id: v.id, name: v.name, description: v.description, instructions: v.instructions, account_title: v.account_title, account_number: v.account_number, is_manual: v.is_manual, is_enabled: v.is_enabled }), `${v.name} saved`, () => { setErrors({}); setOpen(false); }, setErrors); }}>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Name" {...bind("name")} />
            <Input label="Short description" hint="Shown at checkout." {...bind("description")} />
            {m.is_manual && <Input label="Account name" {...bind("account_title")} />}
            {m.is_manual && <Input label="Account number or IBAN" autoComplete="off" {...bind("account_number")} />}
          </div>
          <Input label="Instructions after ordering" as="textarea" rows={3} {...bind("instructions")} />
          <Switch label="Offer this at checkout" checked={v.is_enabled} onChange={(is_enabled) => setV((p) => ({ ...p, is_enabled }))} />
          <button className="btn btn-main" disabled={saving}>{saving ? "Saving" : `Save ${m.name}`}</button>
        </form>
      )}
    </li>
  );
}

function Team({ team, me }: { team: { id: string; email: string; full_name: string | null; role: string }[]; me: { id: string; role: string } }) {
  const { save, saving } = useSave();
  const toast = useToast();
  const [label, setLabel] = useState("");
  const [code, setCode] = useState<string | null>(null);
  const [state, action, pending] = useActionState(changePassword, null);
  const owner = me.role === "owner";
  return (
    <div className="space-y-6">
      <ul className="divide-y divide-leaf/10">
        {team.map((t) => (
          <li key={t.id} className="flex items-center justify-between gap-3 py-3 first:pt-0"><span className="min-w-0"><span className="font-semibold">{t.full_name || t.email}</span>{t.id === me.id && " (you)"} <Pill>{t.role === "owner" ? "Owner" : "Admin"}</Pill><span className="block text-[0.95rem] break-all text-moss">{t.email}</span></span>
            {owner && t.id !== me.id && <Confirm trigger="Remove" title={`Remove ${t.full_name || t.email}?`} body="They lose access to this dashboard straight away." action="Remove access" onConfirm={() => save(() => removeAdmin(t.id), "Access removed")} />}
          </li>
        ))}
      </ul>
      {owner && (
        <form className="rounded-xl bg-[#f7f5ec] p-4" onSubmit={(e) => { e.preventDefault(); save(() => inviteAdmin(label), "Setup code created", (c) => { setCode(c); setLabel(""); }); }}>
          <Input label="Give someone access" value={label} onChange={setLabel} placeholder="Who is it for?" maxLength={120} hint="Creates a code that works once, for 7 days. They open /admin/setup and enter it." />
          <button className="btn btn-small btn-soft mt-3" disabled={saving || !label.trim()}>Create setup code</button>
          {code && <div role="status" className="mt-4 rounded-xl bg-butter p-4"><p>Copy this now. It is shown only once.</p><p className="my-2 font-semibold break-all select-all" data-testid="invite-code">{code}</p><button type="button" className="btn btn-small btn-main" onClick={() => navigator.clipboard.writeText(code).then(() => toast(true, "Code copied"), () => toast(false, "Select the code and copy it by hand"))}>Copy code</button></div>}
        </form>
      )}
      <form action={action} className="border-t border-leaf/10 pt-5">
        <label htmlFor="new-password" className="mb-1 block font-semibold">Change your password</label>
        <div className="flex flex-wrap gap-2"><input id="new-password" name="password" type="password" autoComplete="new-password" minLength={10} maxLength={72} required className="field max-w-xs rounded-xl" /><button className="btn btn-soft" disabled={pending}>Change password</button></div>
        {state && <p role={state.ok ? "status" : "alert"} className={`mt-2 font-medium ${state.ok ? "" : "text-berry"}`}>{state.ok ? "Password changed." : state.message}</p>}
      </form>
    </div>
  );
}

export function SettingsForms({ settings, methods, team, me }: { settings: Settings; methods: PaymentMethod[]; team: { id: string; email: string; full_name: string | null; role: string }[]; me: { id: string; role: string } }) {
  return (
    <div className="max-w-3xl space-y-6">
      <div id="contact" className="scroll-mt-6"><Panel title="Shop details"><Brand s={settings} /></Panel></div>
      <div id="delivery" className="scroll-mt-6"><Panel title="Delivery and orders"><Delivery s={settings} /></Panel></div>
      <div id="payments" className="scroll-mt-6"><Panel title="Payment methods" note="Bank, JazzCash and Easypaisa payments are never marked as paid by themselves. You check each receipt."><ul className="divide-y divide-leaf/10">{methods.map((m) => <Method key={m.id} m={m} />)}</ul></Panel></div>
      <Panel title="People with access"><Team team={team} me={me} /></Panel>
    </div>
  );
}
