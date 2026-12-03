/** Circular progress with the percentage in the middle. */
export function CompletionRing({ percent, size = 88 }: { percent: number; size?: number }) {
  const r = 40
  const length = 2 * Math.PI * r
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={`Profile ${percent}% complete`}
    >
      <svg viewBox="0 0 96 96" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="48" cy="48" r={r} fill="none" strokeWidth="9" className="stroke-lavender" />
        <circle
          cx="48"
          cy="48"
          r={r}
          fill="none"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - percent / 100)}
          className="stroke-primary transition-[stroke-dashoffset] duration-700"
          opacity={percent === 0 ? 0 : 1}
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center text-lg font-bold text-ink"
        aria-hidden="true"
      >
        {percent}%
      </span>
    </div>
  )
}
