"use client";

import { useState } from "react";
import { addOrderNote, setOrderStatus, setPaymentStatus } from "@/lib/actions/admin";
import { ORDER_STATUSES, type OrderStatus, PAYMENT_STATUSES, type PaymentStatus } from "@/lib/types";
import { Confirm, Select } from "./controls";
import { useSave } from "./toast";

const flow: OrderStatus[] = ["pending", "confirmed", "in_production", "ready", "shipped", "delivered"];
const next: Partial<Record<OrderStatus, string>> = { pending: "Confirm this order", confirmed: "Start making it", in_production: "Mark as ready to send", ready: "Mark as shipped", shipped: "Mark as delivered" };

export function OrderControls({ id, status, payment, number }: { id: string; status: OrderStatus; payment: PaymentStatus; number: string }) {
  const { save, saving } = useSave();
  const setStatus = (s: OrderStatus) => save(() => setOrderStatus(id, s), `Order is now: ${ORDER_STATUSES[s]}`);
  const setPay = (s: PaymentStatus) => save(() => setPaymentStatus(id, s), `Payment is now: ${PAYMENT_STATUSES[s]}`);
  return (
    <div className={`space-y-5 ${saving ? "opacity-60" : ""}`} aria-busy={saving}>
      {next[status] && <button type="button" className="btn btn-main w-full" disabled={saving} onClick={() => setStatus(flow[flow.indexOf(status) + 1])}>{next[status]}</button>}
      <Select label="Order status" value={status} onChange={(v) => setStatus(v as OrderStatus)}>
        {Object.entries(ORDER_STATUSES).filter(([k]) => k !== "cancelled" || status === "cancelled").map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </Select>
      {payment === "submitted" && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="btn btn-small btn-main" disabled={saving} onClick={() => setPay("verified")}>Money arrived</button>
          <button type="button" className="btn btn-small btn-soft" disabled={saving} onClick={() => setPay("rejected")}>Reject receipt</button>
        </div>
      )}
      <Select label="Payment status" value={payment} onChange={(v) => setPay(v as PaymentStatus)}>
        {Object.entries(PAYMENT_STATUSES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </Select>
      {status !== "cancelled" && status !== "delivered" && <Confirm trigger="Cancel this order" className="btn btn-small btn-soft w-full text-berry" title={`Cancel ${number}?`} body="The pieces go back into stock and the customer sees the order as cancelled. If they have already paid, remember to return their money." action="Cancel order" onConfirm={() => setStatus("cancelled")} />}
    </div>
  );
}

export function NoteForm({ orderId }: { orderId: string }) {
  const { save, saving } = useSave();
  const [body, setBody] = useState("");
  return (
    <form onSubmit={(e) => { e.preventDefault(); save(() => addOrderNote(orderId, body), "Note added", () => setBody("")); }}>
      <label htmlFor="note" className="mb-1 block font-semibold">Add a note</label>
      <textarea id="note" rows={2} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} className="field rounded-xl" />
      <button className="btn btn-small btn-soft mt-2" disabled={saving || !body.trim()}>Add note</button>
    </form>
  );
}
