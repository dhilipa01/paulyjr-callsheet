import { useEffect, useId, useRef, useState } from 'react'
import type { JSX, RefObject } from 'react'
import { formatCall } from '../../core/time'
import {
  AddRow,
  EditSheet,
  HiddenNotice,
  LIST_LIMITS,
  RowTools,
  SectionBar,
  TextField,
  TimeField,
  blankRow,
  dragMoveAction,
  useEditor,
} from '../editor'
import type { EditorContextValue } from '../editor'
import { useModal } from '../editor/useModal'
import { Chevron, ContactActions, Reveal } from './ContactActions'
import type { SectionProps } from './contract'
import { mailHref, telHref } from './links'
import './People.css'
import './CrewEdit.css'

type CrewRow = SectionProps['doc']['crew'][number]
type Group = { dept: string; rows: CrewRow[] }

const WIDE_REM = 40

/** True once the element is at least 40rem wide, matching the container query in People.css. */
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

function groupByDept(crew: CrewRow[]): Group[] {
  const groups = new Map<string, CrewRow[]>()
  for (const row of crew) {
    const list = groups.get(row.dept)
    if (list) list.push(row)
    else groups.set(row.dept, [row])
  }
  return [...groups].map(([dept, rows]) => ({ dept, rows }))
}

function peopleCount(rows: CrewRow[]): string {
  return `${rows.length} ${rows.length === 1 ? 'person' : 'people'}`
}

/** A tel: or mailto: link, or the plain text when the value is not a usable address. */
function Plain({ href, text }: { href: string | null; text: string }): JSX.Element {
  return href ? <a href={href}>{text}</a> : <>{text}</>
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
      {contacts ? (
        <>
          <div role="cell" className="crew__phone num">
            {contact?.phone ? <Plain href={telHref(contact.phone)} text={contact.phone} /> : null}
          </div>
          <div role="cell" className="crew__email">
            {contact?.email ? <Plain href={mailHref(contact.email)} text={contact.email} /> : null}
          </div>
          <div role="cell" className="people__contact">
            {contact ? (
              <ContactActions name={person.name} phone={contact.phone} email={contact.email} />
            ) : null}
          </div>
        </>
      ) : null}
    </div>
  )
}

function CrewView({ doc, contacts, hour12 }: SectionProps): JSX.Element | null {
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
            {hasContacts ? (
              <>
                <div role="columnheader" className="crew__phone">
                  Phone
                </div>
                <div role="columnheader" className="crew__email">
                  Email
                </div>
                <div role="columnheader" className="people__contact">
                  Contact
                </div>
              </>
            ) : null}
          </div>
        </div>
        {groups.map(({ dept, rows }, index) => {
          const open = !collapsible || !closed.has(dept)
          const panelId = `${baseId}-dept-${index}`
          const count = peopleCount(rows)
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

/* ---------------------------------------------------------------- editing */

type Ed = EditorContextValue

function uniqueDept(rows: CrewRow[]): string {
  const taken = new Set(rows.map((row) => row.dept))
  let name = 'New department'
  for (let n = 2; taken.has(name); n += 1) name = `New department ${n}`
  return name
}

function ConfirmRemoveDept({
  dept,
  count,
  onClose,
  onConfirm,
}: {
  dept: string
  count: number
  onClose: () => void
  onConfirm: () => void
}): JSX.Element {
  const titleId = useId()
  const modal = useModal(onClose)
  return (
    <dialog {...modal} className="ed-dialog ed-confirm" aria-labelledby={titleId}>
      <div className="ed-dialog__body">
        <h2 id={titleId} className="ed-dialog__title">
          Remove {dept}?
        </h2>
        <p>
          {count === 1 ? 'The one person' : `All ${count} people`} in this department will be removed
          from the sheet, with their contact details.
        </p>
        <div className="ed-dialog__actions">
          <button type="button" className="ed-btn" onClick={() => modal.ref.current?.close()}>
            Keep department
          </button>
          <button type="button" className="ed-btn ed-btn--primary" onClick={onConfirm}>
            Remove department
          </button>
        </div>
      </div>
    </dialog>
  )
}

/** The fields of one person, stacked in the sheet and laid in grid cells inline. */
function PersonFields({ ed, person }: { ed: Ed; person: CrewRow }): JSX.Element {
  const contact = ed.sheet.private[person.id] ?? {}
  const patch = (change: Partial<Omit<CrewRow, 'id'>>) =>
    ed.dispatch({ type: 'updateRow', section: 'crew', id: person.id, patch: change })
  const setContact = (change: { phone?: string; email?: string }) =>
    ed.dispatch({ type: 'setContact', personId: person.id, contact: { ...contact, ...change } })
  const who = person.name || 'person'
  return (
    <>
      <div className="crewed__cell crewed__position" data-label="Position">
        <TextField
          label={`Position for ${who}`}
          value={person.position}
          required
          maxLength={80}
          onChange={(position) => patch({ position })}
        />
      </div>
      <div className="crewed__cell crewed__name" data-label="Name">
        <TextField
          label={`Name for ${who}`}
          value={person.name}
          required
          maxLength={80}
          onChange={(name) => patch({ name })}
        />
      </div>
      <div className="crewed__cell crewed__call" data-label="Call">
        <TimeField
          label={`Call for ${who}`}
          value={person.call}
          hour12={ed.hour12}
          onChange={(call) => patch({ call })}
        />
      </div>
      <div className="crewed__cell crewed__phone" data-label="Phone">
        <TextField
          label={`Phone for ${who}`}
          value={contact.phone ?? ''}
          inputMode="tel"
          maxLength={40}
          placeholder="Phone"
          onChange={(phone) => setContact({ phone })}
        />
      </div>
      <div className="crewed__cell crewed__email" data-label="Email">
        <TextField
          label={`Email for ${who}`}
          value={contact.email ?? ''}
          inputMode="email"
          maxLength={120}
          placeholder="Email"
          onChange={(email) => setContact({ email })}
        />
      </div>
      <label className="ed-check crewed__hero">
        <input
          type="checkbox"
          checked={person.hero === true}
          onChange={(event) => patch({ hero: event.target.checked ? true : undefined })}
        />
        Show in header
      </label>
    </>
  )
}

function CrewPerson({
  ed,
  person,
  siblings,
  wide,
}: {
  ed: Ed
  person: CrewRow
  siblings: CrewRow[]
  wide: boolean
}): JSX.Element {
  const [open, setOpen] = useState(false)
  const index = siblings.indexOf(person)

  // moveRow steps through the whole list, so reach the neighbour in the same department by repeating it.
  const move = (delta: -1 | 1) => {
    const target = siblings[index + delta]
    if (!target) return
    const all = ed.sheet.doc.crew
    const steps = Math.abs(
      all.findIndex((row) => row.id === target.id) - all.findIndex((row) => row.id === person.id),
    )
    for (let n = 0; n < steps; n += 1) {
      ed.dispatch({ type: 'moveRow', section: 'crew', id: person.id, delta })
    }
  }
  const remove = () => ed.dispatch({ type: 'removeRow', section: 'crew', id: person.id })
  // A drag stays inside the department: the distance is measured in whole-list places so the row lands beside its neighbour.
  const drag = (delta: number) => {
    const target = siblings[index + delta]
    if (!target) return
    const all = ed.sheet.doc.crew
    const places = all.findIndex((row) => row.id === target.id) - all.findIndex((row) => row.id === person.id)
    ed.dispatch(dragMoveAction('crew', person.id, places))
  }
  const tools = (
    <RowTools
      index={index}
      count={siblings.length}
      label={person.name || 'person'}
      onMove={move}
      onDragMove={wide ? drag : undefined}
      onRemove={remove}
    />
  )

  if (wide) {
    return (
      <div className="crewed__row ed-row">
        <PersonFields ed={ed} person={person} />
        <div className="crewed__tools no-print">{tools}</div>
      </div>
    )
  }
  return (
    <div className="crewed__row crewed__row--compact ed-row">
      <div className="crewed__summary">
        <p className="people__name">{person.name}</p>
        <p className="people__sub">{person.position}</p>
      </div>
      <span className="time crewed__time">{formatCall(person.call, { hour12: ed.hour12 })}</span>
      <button
        type="button"
        className="ed-btn crewed__edit no-print"
        aria-label={`Edit ${person.name || 'person'}`}
        onClick={() => setOpen(true)}
      >
        Edit
      </button>
      <EditSheet open={open} onClose={() => setOpen(false)} title={person.name || 'Crew member'}>
        <div className="crewed__sheet">
          <PersonFields ed={ed} person={person} />
          <div className="crewed__sheet-tools">{tools}</div>
        </div>
      </EditSheet>
    </div>
  )
}

/** The editing view. `wide` is a parameter so the markup of both layouts can be rendered in tests. */
export function CrewEditing({ ed, wide }: { ed: Ed; wide: boolean }): JSX.Element {
  const baseId = useId()
  const doc = ed.sheet.doc
  const hidden = doc.hidden.includes('crew')
  const groups = groupByDept(doc.crew)
  const groupKey = (group: Group) => group.rows[0]?.id ?? group.dept
  const [closed, setClosed] = useState<Set<string>>(() => new Set(groups.slice(1).map(groupKey)))
  const [removing, setRemoving] = useState<Group | null>(null)
  const full = doc.crew.length >= LIST_LIMITS.crew

  const reveal = (key: string) =>
    setClosed((prev) => {
      if (!prev.has(key)) return prev
      const next = new Set(prev)
      next.delete(key)
      return next
    })
  const toggle = (key: string) =>
    setClosed((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  const addPerson = (dept: string, key: string) => {
    ed.dispatch({ type: 'addRow', section: 'crew', row: { ...blankRow('crew', ed.sheet), dept } })
    reveal(key)
  }
  const rename = (group: Group, dept: string) => {
    for (const row of group.rows) {
      ed.dispatch({ type: 'updateRow', section: 'crew', id: row.id, patch: { dept } })
    }
  }

  return (
    <>
      <SectionBar
        id="crew-title"
        title="Crew"
        count={doc.crew.length}
        hidden={hidden}
        onToggleHidden={() => ed.dispatch({ type: 'toggleHidden', section: 'crew' })}
      />
      {hidden ? (
        <HiddenNotice
          name="Crew"
          onShow={() => ed.dispatch({ type: 'toggleHidden', section: 'crew' })}
        />
      ) : null}
      <div className={hidden ? 'crewed crewed--hidden' : 'crewed'}>
        {groups.map((group, index) => {
          const key = groupKey(group)
          const open = wide || !closed.has(key)
          const panelId = `${baseId}-dept-${index}`
          return (
            <div key={key} className="crewed__group">
              <div className="crewed__bar">
                {wide ? null : (
                  <button
                    type="button"
                    className="crewed__chevron no-print"
                    aria-expanded={open}
                    aria-controls={panelId}
                    aria-label={`${group.dept}, ${peopleCount(group.rows)}`}
                    onClick={() => toggle(key)}
                  >
                    <Chevron />
                  </button>
                )}
                <div className="crewed__dept">
                  <TextField
                    label={`Department name, ${group.dept}`}
                    value={group.dept}
                    required
                    maxLength={80}
                    onChange={(dept) => rename(group, dept)}
                  />
                </div>
                <span className="crew__dept-count crewed__count">{peopleCount(group.rows)}</span>
                <button
                  type="button"
                  className="ed-btn crewed__remove no-print"
                  onClick={() => setRemoving(group)}
                >
                  Remove department
                </button>
              </div>
              <div id={panelId} className="crewed__rows" hidden={!open}>
                {wide ? (
                  <div className="crewed__head no-print" aria-hidden="true">
                    <span>Position</span>
                    <span>Name</span>
                    <span>Call</span>
                    <span>Phone</span>
                    <span>Email</span>
                    <span>Header</span>
                    <span />
                  </div>
                ) : null}
                {group.rows.map((person) => (
                  <CrewPerson
                    key={person.id}
                    ed={ed}
                    person={person}
                    siblings={group.rows}
                    wide={wide}
                  />
                ))}
                {full ? null : (
                  <div className="no-print">
                    <AddRow label="Add crew" onClick={() => addPerson(group.dept, key)} />
                  </div>
                )}
              </div>
            </div>
          )
        })}
        {full ? null : (
          <div className="no-print">
            <AddRow
              label="Add department"
              onClick={() => {
                const dept = uniqueDept(doc.crew)
                ed.dispatch({
                  type: 'addRow',
                  section: 'crew',
                  row: { ...blankRow('crew', ed.sheet), dept },
                })
              }}
            />
          </div>
        )}
      </div>
      {removing ? (
        <ConfirmRemoveDept
          dept={removing.dept}
          count={removing.rows.length}
          onClose={() => setRemoving(null)}
          onConfirm={() => {
            for (const row of removing.rows) {
              ed.dispatch({ type: 'removeRow', section: 'crew', id: row.id })
            }
            setRemoving(null)
          }}
        />
      ) : null}
    </>
  )
}

function CrewEditor({ ed }: { ed: Ed }): JSX.Element {
  const sectionRef = useRef<HTMLElement>(null)
  const wide = useIsWide(sectionRef)
  return (
    <section
      ref={sectionRef}
      className="sheet-section crew crew--editing"
      aria-labelledby="crew-title"
    >
      <CrewEditing ed={ed} wide={wide} />
    </section>
  )
}

export function Crew(props: SectionProps): JSX.Element | null {
  const ed = useEditor()
  return ed ? <CrewEditor ed={ed} /> : <CrewView {...props} />
}
