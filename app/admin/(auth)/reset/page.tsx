import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ResetForm } from "@/components/admin/password-forms";
import { currentAdmin } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function Reset() {
  if (!(await currentAdmin()).admin) redirect("/admin/forgot?expired=1");
  return (
    <>
      <h1 className="mb-6 text-4xl">Choose a new password</h1>
      <ResetForm />
    </>
  );
}
