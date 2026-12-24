"use client";

export default function StoreError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="wrap max-w-xl py-24 text-center">
      <h1 className="text-5xl">We dropped a stitch</h1>
      <p className="mt-4 mb-8 text-lg text-moss">This page could not load just now. Your cart is safe.</p>
      <button type="button" className="btn btn-main" onClick={reset}>Try again</button>
    </div>
  );
}
