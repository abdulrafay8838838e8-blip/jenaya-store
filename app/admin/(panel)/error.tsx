"use client";

export default function PanelError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="py-20 text-center">
      <h1 className="text-4xl">This screen could not load</h1>
      <p className="mt-3 mb-6 text-moss">The database did not answer. Nothing you saved has been lost.</p>
      <button type="button" className="btn btn-main" onClick={reset}>Try again</button>
    </div>
  );
}
