import Link from "next/link";
import { ORDER_STATUSES, type OrderStatus, PAYMENT_STATUSES, type PaymentStatus } from "@/lib/types";

export function PageHead({ title, note, back, children }: { title: string; note?: React.ReactNode; back?: { href: string; label: string }; children?: React.ReactNode }) {
  return (
    <header className="mb-7">
      {back && <Link href={back.href} className="mb-2 inline-block text-[0.95rem] text-moss underline-offset-4 hover:underline">Back to {back.label}</Link>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[2.2rem] leading-tight break-words">{title}</h1>
          {note && <p className="mt-1 max-w-2xl text-moss">{note}</p>}
        </div>
        {children && <div className="flex flex-wrap gap-2.5">{children}</div>}
      </div>
    </header>
  );
}

export function Panel({ title, note, action, children, className = "", flush }: { title?: string; note?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; flush?: boolean }) {
  return (
    <section className={`rounded-2xl bg-white ring-1 ring-leaf/10 ${flush ? "overflow-hidden" : ""} ${className}`}>
      {title && (
        <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-1 sm:px-6">
          <div>
            <h2 className="font-sans text-[1.1rem] leading-snug font-semibold">{title}</h2>
            {note && <p className="mt-0.5 text-[0.95rem] text-moss">{note}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={flush ? "" : "px-5 pt-3 pb-5 sm:px-6"}>{children}</div>
    </section>
  );
}

const orderTone: Record<OrderStatus, string> = { pending: "bg-butter", confirmed: "bg-lavender", in_production: "bg-lavender", ready: "bg-lavender", shipped: "bg-mist", delivered: "bg-sage", cancelled: "bg-leaf/10 text-moss" };
const payTone: Record<PaymentStatus, string> = { pending: "bg-leaf/10", submitted: "bg-butter", verified: "bg-sage", rejected: "bg-pink", refunded: "bg-leaf/10 text-moss" };
const pill = "inline-block rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap";
export const OrderPill = ({ status }: { status: OrderStatus }) => <span className={`${pill} ${orderTone[status]}`}>{ORDER_STATUSES[status]}</span>;
export const PayPill = ({ status }: { status: PaymentStatus }) => <span className={`${pill} ${payTone[status]}`}>{PAYMENT_STATUSES[status]}</span>;
export const Pill = ({ tone = "bg-leaf/10", children }: { tone?: string; children: React.ReactNode }) => <span className={`${pill} ${tone}`}>{children}</span>;

export function Empty({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <p className="font-display text-2xl">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-md text-moss">{children}</div>}
    </div>
  );
}

export function Pager({ page, pages, href }: { page: number; pages: number; href: (n: number) => string }) {
  if (pages < 2) return null;
  return (
    <nav aria-label="Pages" className="mt-5 flex items-center justify-end gap-3">
      {page > 1 && <Link className="btn btn-small btn-soft" href={href(page - 1)}>Previous</Link>}
      <span className="text-moss">Page {page} of {pages}</span>
      {page < pages && <Link className="btn btn-small btn-soft" href={href(page + 1)}>Next</Link>}
    </nav>
  );
}

export const th = "px-3 py-3 text-left text-[0.95rem] font-semibold text-moss first:pl-4 last:pr-4 sm:px-4 sm:first:pl-6 sm:last:pr-6 whitespace-nowrap";
export const td = "px-3 py-3.5 align-middle first:pl-4 last:pr-4 sm:px-4 sm:first:pl-6 sm:last:pr-6";
