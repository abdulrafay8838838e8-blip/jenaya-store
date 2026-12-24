export default function Loading() {
  return (
    <div role="status" aria-label="Loading" className="space-y-5">
      <div className="h-11 w-56 animate-pulse rounded-xl bg-leaf/10" />
      <div className="h-96 animate-pulse rounded-2xl bg-white" />
    </div>
  );
}
