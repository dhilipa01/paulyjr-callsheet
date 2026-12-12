function monogram(title: string): string {
  return title
    .split(/\s+/)
    .filter((word) => word.length > 0)
    .slice(0, 3)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase()
}

const HEXAGON = 'M60 3 L113 33.5 L113 104.5 L60 135 L7 104.5 L7 33.5 Z'
const HOLES = [0, 1, 2, 3, 4]

// Decorative production badge: the title is already in the page heading.
export function HeroBadge({ title }: { title: string }) {
  const letters = monogram(title)
  return (
    <svg
      className="hero-badge"
      viewBox="0 0 120 138"
      aria-hidden="true"
      focusable="false"
      fill="none"
      stroke="currentColor"
    >
      <path className="hero-badge__outline" d={HEXAGON} pathLength={1} strokeWidth={3} strokeLinejoin="round" />
      <g className="hero-badge__holes" strokeWidth={1.5}>
        {HOLES.map((i) => (
          <g key={i}>
            <rect x={16} y={42 + i * 11} width={6} height={7} rx={1.5} />
            <rect x={98} y={42 + i * 11} width={6} height={7} rx={1.5} />
          </g>
        ))}
      </g>
      {letters ? (
        <text
          className="hero-badge__letters"
          x={60}
          y={70}
          textAnchor="middle"
          dominantBaseline="central"
          fill="currentColor"
          stroke="none"
        >
          {letters}
        </text>
      ) : null}
    </svg>
  )
}
