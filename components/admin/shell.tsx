"use client";

import { ExternalLink, FileText, House, Inbox, LayoutDashboard, LogOut, type LucideIcon, Menu, Package, Receipt, Settings, Shapes, TicketPercent, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { Logo } from "@/components/ui/logo";
import { signOut } from "@/lib/actions/auth";

const nav: [string, string, LucideIcon][] = [
  ["/admin", "Overview", LayoutDashboard],
  ["/admin/orders", "Orders", Receipt],
  ["/admin/products", "Products", Package],
  ["/admin/categories", "Categories", Shapes],
  ["/admin/customers", "Customers", Users],
  ["/admin/discounts", "Discounts", TicketPercent],
  ["/admin/messages", "Messages", Inbox],
  ["/admin/homepage", "Homepage", House],
  ["/admin/pages", "Pages and policies", FileText],
  ["/admin/settings", "Settings", Settings],
];

export function Shell({ name, counts, children }: { name: string; counts: Record<string, number>; children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const links = (
    <nav aria-label="Dashboard" className="flex flex-1 flex-col gap-0.5 overflow-y-auto">
      {nav.map(([href, label, Icon]) => {
        const here = href === "/admin" ? path === href : path.startsWith(href);
        return (
          <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={here ? "page" : undefined} className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 font-medium text-ivory/85 hover:bg-ivory/10 hover:text-ivory aria-[current=page]:bg-ivory aria-[current=page]:text-leaf">
            <Icon aria-hidden className="size-[1.15rem]" strokeWidth={1.9} />
            <span className="flex-1">{label}</span>
            {counts[href] > 0 && <span className="rounded-full bg-yarn px-2 text-sm font-bold text-leaf">{counts[href]}<span className="sr-only"> waiting</span></span>}
          </Link>
        );
      })}
    </nav>
  );
  const foot = (
    <div className="mt-4 space-y-0.5 border-t border-ivory/20 pt-4 text-ivory/85">
      <a href="/" target="_blank" className="flex min-h-11 items-center gap-3 rounded-xl px-3.5 font-medium hover:bg-ivory/10"><ExternalLink aria-hidden className="size-[1.15rem]" /> View the shop</a>
      <form action={signOut}><button className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 font-medium hover:bg-ivory/10"><LogOut aria-hidden className="size-[1.15rem]" /> Sign out</button></form>
      <p className="truncate px-3.5 pt-2 text-sm text-ivory/75">Signed in as {name}</p>
    </div>
  );
  return (
    <div className="lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-leaf p-4 lg:flex">
        <Link href="/admin" className="mb-6 block px-2 pt-2 text-ivory"><Logo className="h-12" yarn="#F2B8C4" /></Link>
        {links}
        {foot}
      </aside>
      <div className="sticky top-0 z-30 flex items-center justify-between bg-leaf px-4 py-2 text-ivory lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" className="-ml-2 grid size-11 place-items-center rounded-full"><Menu aria-hidden /></button>
        <Logo className="h-10" yarn="#F2B8C4" />
        <span className="size-11" />
      </div>
      <Dialog open={open} onClose={() => setOpen(false)} label="Menu" side="left">
        <div className="flex h-full flex-col bg-leaf p-4 pt-16">{links}{foot}</div>
      </Dialog>
      <main className="min-w-0 px-4 pt-7 pb-24 sm:px-8 lg:px-10 lg:pt-9"><div className="mx-auto max-w-[1180px]">{children}</div></main>
    </div>
  );
}
