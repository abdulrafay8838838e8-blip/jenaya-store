import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/admin/auth-form";
import { currentAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if ((await currentAdmin()).admin) redirect("/admin");
  const { next } = await searchParams;
  return (
    <>
      <h1 className="mb-6 text-4xl">Sign in to your shop</h1>
      <AuthForm mode="login" next={typeof next === "string" ? next : ""} />
      <p className="mt-6"><Link href="/admin/forgot" className="link">I forgot my password</Link></p>
    </>
  );
}
