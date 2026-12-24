import type { Metadata } from "next";

export const metadata: Metadata = { title: { default: "Dashboard", template: "%s | Jenaya dashboard" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh bg-[#f7f5ec] text-base">{children}</div>;
}
