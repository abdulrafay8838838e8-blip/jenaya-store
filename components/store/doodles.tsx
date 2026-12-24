/** Hand-drawn marks in the style Jenaya draws over its own photographs. */
const shapes = {
  rays: { box: "0 0 60 60", d: ["M8 34L2 14", "M24 26L26 4", "M40 32L56 14"] },
  heart: { box: "0 0 60 56", d: ["M30 50C12 38 3 26 7 14C11 3 25 4 29 18C33 4 48 2 53 13C58 26 46 39 29 51"] },
  sparkle: { box: "0 0 50 60", d: ["M25 3C27 21 31 27 47 30C31 33 27 39 25 57C23 39 19 33 3 30C19 27 23 21 25 3Z"] },
  loop: { box: "0 0 110 60", d: ["M3 46C22 58 52 48 52 28C52 12 34 14 36 30C38 48 74 46 100 18", "M84 16L101 17L98 34"] },
  brackets: { box: "0 0 40 90", d: ["M6 4C24 26 24 62 8 86", "M22 14C34 32 34 56 24 74"] },
  scribble: { box: "0 0 200 16", d: ["M3 10C40 2 70 14 104 7C138 1 160 13 197 6"] },
} as const;

export function Doodle({ shape, className = "", i = 0, width = 3 }: { shape: keyof typeof shapes; className?: string; i?: number; width?: number }) {
  const s = shapes[shape];
  return (
    <svg viewBox={s.box} aria-hidden className={`draw pointer-events-none ${className}`} style={{ "--i": i } as React.CSSProperties} fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round">
      {s.d.map((d) => (
        <path key={d} d={d} pathLength={1} />
      ))}
    </svg>
  );
}
