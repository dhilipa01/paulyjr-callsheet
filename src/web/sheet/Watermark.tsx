import { useId } from 'react'

const MAX_BRAND = 24

export function Watermark({ brand, draft }: { brand: string; draft: boolean }) {
  const id = `wm-${useId().replace(/[^a-zA-Z0-9_-]/g, '_')}`
  const text = Array.from(brand).slice(0, MAX_BRAND).join('')
  const tileW = Math.max(240, text.length * 30 + 60)
  const tileH = 160
  return (
    <>
      <div className="watermark watermark--brand" aria-hidden="true">
        <svg width="100%" height="100%" focusable="false">
          <defs>
            <pattern id={id} width={tileW} height={tileH} patternUnits="userSpaceOnUse">
              <text
                x={tileW / 2}
                y={tileH / 2}
                textAnchor="middle"
                dominantBaseline="central"
                fontSize={48}
                fontWeight={800}
                fill="currentColor"
                transform={`rotate(-30 ${tileW / 2} ${tileH / 2})`}
              >
                {text}
              </text>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      </div>
      {draft ? (
        <div className="watermark watermark--draft" aria-hidden="true">
          <span>DRAFT</span>
        </div>
      ) : null}
    </>
  )
}
