/** Circular progress with the percentage in the middle. */
export function CompletionRing({
  percent,
  size = 88,
  label = `Profile ${percent}% complete`,
}: {
  percent: number
  size?: number
  label?: string
}) {
  const r = 40
  const length = 2 * Math.PI * r
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="img"
      aria-label={label}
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
        className={`absolute inset-0 flex items-center justify-center font-bold text-ink ${size < 70 ? 'text-sm' : 'text-lg'}`}
        aria-hidden="true"
      >
        {percent}%
      </span>
    </div>
  )
}
