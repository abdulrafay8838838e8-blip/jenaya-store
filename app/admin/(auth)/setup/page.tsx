import type { Metadata } from "next";
import Link from "next/link";
import { AuthForm } from "@/components/admin/auth-form";

export const metadata: Metadata = { title: "Set up your account" };

export default function Setup() {
  return (
    <>
      <h1 className="mb-2 text-4xl">Set up your account</h1>
      <p className="mb-6 text-moss">You need a one-time setup code from the shop owner. Each code works once.</p>
      <AuthForm mode="setup" next="" />
      <p className="mt-6"><Link href="/admin/login" className="link">I already have an account</Link></p>
    </>
  );
}
