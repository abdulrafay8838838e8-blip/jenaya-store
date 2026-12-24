"use client";

import { useState } from "react";
import { money } from "@/lib/format";

type Day = { day: string; orders: number; total_paisa: number };
const label = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

/** A round number at or above the largest value, so gridlines read cleanly. */
function ceiling(max: number) {
  const rupees = max / 100;
  const p = 10 ** Math.floor(Math.log10(rupees));
  return ([1, 2, 4, 5, 10].find((n) => n * p >= rupees) ?? 10) * p * 100;
}

export function SalesChart({ data, symbol }: { data: Day[]; symbol: string }) {
  const [at, setAt] = useState<number | null>(null);
  const max = Math.max(...data.map((d) => d.total_paisa));
  const total = data.reduce((n, d) => n + d.total_paisa, 0);
  const orders = data.reduce((n, d) => n + d.orders, 0);
  if (max === 0) return <p className="py-14 text-center text-moss">No orders in this period yet.</p>;
  const top = ceiling(max);
  const W = 1000, H = 240, slot = W / data.length, bar = Math.min(slot - 2, 26);
  const every = Math.ceil(data.length / 8);
  const d = at === null ? null : data[at];
  return (
    <figure>
      <figcaption className="mb-4 min-h-6" aria-live="off">
        {d ? <><strong>{label(d.day)}:</strong> {money(d.total_paisa, symbol)} from {d.orders} {d.orders === 1 ? "order" : "orders"}</> : <><strong>{money(total, symbol)}</strong> from {orders} {orders === 1 ? "order" : "orders"}</>}
      </figcaption>
      <div className="grid grid-cols-[auto_1fr] gap-x-3">
        <div className="flex flex-col justify-between text-right text-sm text-moss tabular-nums" style={{ height: 200 }} aria-hidden>
          {[top, top / 2, 0].map((v) => <span key={v} className="-my-2.5">{money(v, symbol)}</span>)}
        </div>
        <div className="relative" style={{ height: 200 }} onPointerLeave={() => setAt(null)}>
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="absolute inset-0 size-full" aria-hidden>
            {[0, 0.5, 1].map((g) => <line key={g} x1={0} x2={W} y1={H * g} y2={H * g} stroke="#33452F" strokeOpacity={g === 1 ? 0.35 : 0.12} vectorEffect="non-scaling-stroke" />)}
          </svg>
          <div className="absolute inset-0 flex">
            {data.map((x, i) => (
              <div key={x.day} className="relative flex-1" onPointerEnter={() => setAt(i)}>
                {x.total_paisa > 0 && <div className="absolute bottom-0 left-1/2 -translate-x-1/2 rounded-t-[4px] transition-colors" style={{ height: `${(x.total_paisa / top) * 100}%`, width: `min(calc(100% - 2px), ${bar}px)`, background: at === i ? "#33452f" : "#5f7f4a" }} />}
              </div>
            ))}
          </div>
        </div>
        <span />
        <div className="relative mt-2 h-5 text-sm text-moss" aria-hidden>
          {data.map((x, i) => i % every === 0 && <span key={x.day} className="absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0" style={{ left: `${((i + 0.5) / data.length) * 100}%` }}>{label(x.day)}</span>)}
        </div>
      </div>
      <details className="mt-4 text-[0.95rem]">
        <summary className="w-fit underline underline-offset-4">Show the numbers</summary>
        <table className="mt-2 w-full max-w-md tabular-nums">
          <thead><tr className="text-left text-moss"><th className="py-1 font-semibold">Day</th><th className="font-semibold">Orders</th><th className="text-right font-semibold">Value</th></tr></thead>
          <tbody>{data.filter((x) => x.orders > 0).map((x) => <tr key={x.day} className="border-t border-leaf/10"><td className="py-1.5">{label(x.day)}</td><td>{x.orders}</td><td className="text-right">{money(x.total_paisa, symbol)}</td></tr>)}</tbody>
        </table>
      </details>
    </figure>
  );
}
