import type { JSX } from 'react'
import { formatCall } from '../../core/time'
import type { SectionProps } from './contract'
import './People.css'

export function Extras({ doc, hour12 }: SectionProps): JSX.Element | null {
  if (doc.extras.length === 0) return null

  return (
    <section className="sheet-section extras" aria-labelledby="extras-title">
      <h2 id="extras-title" className="sheet-section__title">
        Extras
      </h2>
      <div className="people" role="table" aria-label="Extras">
        <div className="people__head" role="rowgroup">
          <div role="row" className="people__row people__row--head">
            <div role="columnheader">Qty</div>
            <div role="columnheader">Character</div>
            <div role="columnheader">Call</div>
            <div role="columnheader">On set</div>
          </div>
        </div>
        <div className="people__body" role="rowgroup">
          {doc.extras.map((extra) => (
            <div key={extra.id} role="row" className="people__row">
              <div role="cell" className="people__qty">
                <span className="people__label" aria-hidden="true">
                  Qty
                </span>
                <span className="num">{extra.qty}</span>
              </div>
              <div role="cell" className="people__name">
                {extra.character}
                {extra.optional ? (
                  <>
                    {' '}
                    <span className="chip">Optional</span>
                  </>
                ) : null}
              </div>
              <div role="cell" className="people__time">
                <span className="people__label" aria-hidden="true">
                  Call
                </span>
                <span className="time">{formatCall(extra.call, { hour12 })}</span>
              </div>
              <div role="cell" className="people__time">
                <span className="people__label" aria-hidden="true">
                  On set
                </span>
                <span className="time">{formatCall(extra.onSet, { hour12 })}</span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
