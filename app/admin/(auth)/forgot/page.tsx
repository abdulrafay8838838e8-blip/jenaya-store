import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "@/components/admin/password-forms";

export const metadata: Metadata = { title: "Forgotten password" };

export default async function Forgot({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <>
      <h1 className="mb-2 text-4xl">Forgotten password</h1>
      <p className="mb-6 text-moss">Enter your email address and we will send a link to choose a new one. Open the link in this same browser.</p>
      {expired && <p role="alert" className="mb-5 rounded-2xl bg-pink px-4 py-3 font-medium">That link has expired or was opened in a different browser. Ask for a new one here.</p>}
      <ForgotForm />
      <p className="mt-6"><Link href="/admin/login" className="link">Back to sign in</Link></p>
    </>
  );
}
