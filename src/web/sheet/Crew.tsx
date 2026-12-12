import { useEffect, useId, useRef, useState } from 'react'
import type { JSX, RefObject } from 'react'
import { formatCall } from '../../core/time'
import { Chevron, ContactActions, Reveal } from './ContactActions'
import type { SectionProps } from './contract'
import './People.css'

type CrewRow = SectionProps['doc']['crew'][number]

const WIDE_REM = 48

/** True once the element is at least 48rem wide, matching the container query in People.css. */
function useIsWide(ref: RefObject<HTMLElement | null>): boolean {
  const [wide, setWide] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(([entry]) => {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16
      setWide((entry?.contentRect.width ?? 0) >= WIDE_REM * rem)
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [ref])
  return wide
}

function groupByDept(crew: CrewRow[]): { dept: string; rows: CrewRow[] }[] {
  const groups = new Map<string, CrewRow[]>()
  for (const row of crew) {
    const list = groups.get(row.dept)
    if (list) list.push(row)
    else groups.set(row.dept, [row])
  }
  return [...groups].map(([dept, rows]) => ({ dept, rows }))
}

function CrewLine({
  person,
  contacts,
  hour12,
}: {
  person: CrewRow
  contacts: SectionProps['contacts']
  hour12: boolean
}): JSX.Element {
  const contact = contacts?.[person.id]
  return (
    <div role="row" className="people__row">
      <div role="cell" className="people__sub">
        {person.position}
      </div>
      <div role="cell" className="people__name">
        {person.name}
      </div>
      <div role="cell" className="people__time">
        <span className="people__label" aria-hidden="true">
          Call
        </span>
        <span className="time">{formatCall(person.call, { hour12 })}</span>
      </div>
      {contact ? (
        <div role="cell" className="people__contact">
          <ContactActions name={person.name} phone={contact.phone} email={contact.email} />
        </div>
      ) : null}
    </div>
  )
}

export function Crew({ doc, contacts, hour12 }: SectionProps): JSX.Element | null {
  const baseId = useId()
  const sectionRef = useRef<HTMLElement>(null)
  const wide = useIsWide(sectionRef)
  const groups = groupByDept(doc.crew)
  const [closed, setClosed] = useState<Set<string>>(
    () => new Set(groups.slice(1).map((group) => group.dept)),
  )

  if (groups.length === 0) return null
  const hasContacts = contacts !== undefined
  const collapsible = !wide

  const toggle = (dept: string) =>
    setClosed((prev) => {
      const next = new Set(prev)
      if (next.has(dept)) next.delete(dept)
      else next.add(dept)
      return next
    })

  return (
    <section ref={sectionRef} className="sheet-section crew" aria-labelledby="crew-title">
      <h2 id="crew-title" className="sheet-section__title">
        Crew
      </h2>
      <div
        className={hasContacts ? 'people people--contacts' : 'people'}
        role="table"
        aria-label="Crew"
      >
        <div className="people__head" role="rowgroup">
          <div role="row" className="people__row people__row--head">
            <div role="columnheader">Position</div>
            <div role="columnheader">Name</div>
            <div role="columnheader">Call</div>
            {hasContacts ? <div role="columnheader">Contact</div> : null}
          </div>
        </div>
        {groups.map(({ dept, rows }, index) => {
          const open = !collapsible || !closed.has(dept)
          const panelId = `${baseId}-dept-${index}`
          const count = `${rows.length} ${rows.length === 1 ? 'person' : 'people'}`
          const lines = rows.map((person) => (
            <CrewLine key={person.id} person={person} contacts={contacts} hour12={hour12} />
          ))
          return (
            <div key={dept} className="crew__group people__body" role="rowgroup">
              <div role="row" className="crew__dept">
                <div role="rowheader" className="crew__dept-cell">
                  {collapsible ? (
                    <button
                      type="button"
                      className="crew__dept-button"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => toggle(dept)}
                    >
                      <span className="crew__dept-name">{dept}</span>
                      <span className="crew__dept-count">{count}</span>
                      <Chevron />
                    </button>
                  ) : (
                    <>
                      <span className="crew__dept-name">{dept}</span>
                      <span className="crew__dept-count">{count}</span>
                    </>
                  )}
                </div>
              </div>
              <Reveal id={panelId} open={open} rows>
                {lines}
              </Reveal>
            </div>
          )
        })}
      </div>
    </section>
  )
}
