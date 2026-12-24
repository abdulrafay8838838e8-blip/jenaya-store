import Image from "next/image";
import Link from "next/link";

export default function NotFound() {
  return (
    <div className="wrap max-w-xl py-16 text-center">
      <Image src="/assets/yarn.svg" alt="" width={190} height={180} unoptimized className="mx-auto" />
      <h1 className="mt-6 text-5xl">This page has unravelled</h1>
      <p className="mt-4 mb-8 text-lg text-moss">The page or piece you wanted is not here any more.</p>
      <Link href="/shop" className="btn btn-main">Go to the shop</Link>
    </div>
  );
}
