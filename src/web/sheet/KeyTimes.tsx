import { formatCall, sortByCall } from '../../core/time'
import type { SectionProps } from './contract'

export function KeyTimes({ doc, hour12 }: SectionProps) {
  if (doc.keyTimes.length === 0) return null
  const rows = sortByCall(doc.keyTimes, (k) => k.call)
  return (
    <section className="sheet-section key-times" aria-labelledby="key-times-title">
      <h2 id="key-times-title" className="sheet-section__title">
        Key times
      </h2>
      <dl className="key-times__grid">
        {rows.map((k) => (
          <div className="key-times__item" key={k.id}>
            <dt>{k.label}</dt>
            <dd>
              <span className="time">{formatCall(k.call, { hour12 })}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
