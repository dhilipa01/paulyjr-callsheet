import type { JSX } from 'react'
import { formatCall } from '../../core/time'
import { ContactActions } from './ContactActions'
import type { SectionProps } from './contract'
import './People.css'

export function Talent({ doc, contacts, hour12 }: SectionProps): JSX.Element | null {
  if (doc.talent.length === 0) return null
  const hasContacts = contacts !== undefined

  return (
    <section className="sheet-section talent" aria-labelledby="talent-title">
      <h2 id="talent-title" className="sheet-section__title">
        Talent
      </h2>
      <div
        className={hasContacts ? 'people people--contacts' : 'people'}
        role="table"
        aria-label="Talent"
      >
        <div className="people__head" role="rowgroup">
          <div role="row" className="people__row people__row--head">
            <div role="columnheader">Name</div>
            <div role="columnheader">Character</div>
            <div role="columnheader">Status</div>
            <div role="columnheader">Pickup</div>
            <div role="columnheader">Call</div>
            <div role="columnheader">Set</div>
            {hasContacts ? <div role="columnheader">Contact</div> : null}
          </div>
        </div>
        <div className="people__body" role="rowgroup">
          {doc.talent.map((person) => {
            const contact = contacts?.[person.id]
            return (
              <div key={person.id} role="row" className="people__row">
                <div role="cell" className="people__name">
                  {person.name}
                </div>
                <div role="cell" className="people__sub">
                  {person.character}
                </div>
                <div role="cell" className="people__status">
                  <span className="chip">{person.status}</span>
                </div>
                <div role="cell" className="people__time">
                  <span className="people__label" aria-hidden="true">
                    Pickup
                  </span>
                  <span className="time">{formatCall(person.pickup, { hour12 })}</span>
                </div>
                <div role="cell" className="people__time">
                  <span className="people__label" aria-hidden="true">
                    Call
                  </span>
                  <span className="time">{formatCall(person.call, { hour12 })}</span>
                </div>
                <div role="cell" className="people__time">
                  <span className="people__label" aria-hidden="true">
                    Set
                  </span>
                  <span className="time">{formatCall(person.set, { hour12 })}</span>
                </div>
                {contact ? (
                  <div role="cell" className="people__contact">
                    <ContactActions name={person.name} phone={contact.phone} email={contact.email} />
                  </div>
                ) : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
