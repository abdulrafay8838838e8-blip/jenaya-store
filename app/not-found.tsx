import Link from "next/link";
import { Logo } from "@/components/ui/logo";

export default function NotFound() {
  return (
    <main className="wrap grid min-h-dvh max-w-xl place-content-center justify-items-center text-center">
      <Logo className="h-16" />
      <h1 className="mt-8 text-5xl">This page has unravelled</h1>
      <p className="mt-4 mb-8 text-lg text-moss">There is nothing at this address.</p>
      <Link href="/" className="btn btn-main">Go to the homepage</Link>
    </main>
  );
}
