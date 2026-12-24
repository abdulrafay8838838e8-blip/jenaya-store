export default function Loading() {
  return (
    <div className="wrap pt-12" role="status" aria-label="Loading">
      <div className="skeleton h-14 w-2/3 max-w-md" />
      <div className="mt-12 grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton aspect-[4/5]" />
        ))}
      </div>
    </div>
  );
}
