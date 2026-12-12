import { useState } from 'react'
import type { JSX } from 'react'
import { formatCall } from '../../core/time'
import type { Doc } from '../../core/schema'
import {
  AddRow,
  blankRow,
  dragMoveAction,
  EditSheet,
  HiddenNotice,
  LIST_LIMITS,
  RowTools,
  SectionBar,
  TextField,
  TimeField,
  useEditor,
} from '../editor'
import type { EditorContextValue } from '../editor'
import { ContactActions } from './ContactActions'
import type { SectionProps } from './contract'
import { mailHref, telHref } from './links'
import './People.css'
import './TalentExtras.css'

type TalentRow = Doc['talent'][number]

const STATUSES = ['W', 'SW', 'SWF', 'WF', 'H', 'R']
const LEGEND = 'W work, SW start work, SWF start work finish, WF work finish, H hold, R rehearse'

function ContactText({ phone, email }: { phone?: string; email?: string }): JSX.Element {
  const tel = phone ? telHref(phone) : null
  const mail = email ? mailHref(email) : null
  return (
    <>
      <div role="cell" className="people__phone te-contact-text te-wide-only">
        {phone ? tel ? <a href={tel}>{phone}</a> : phone : null}
      </div>
      <div role="cell" className="people__email te-contact-text te-wide-only">
        {email ? mail ? <a href={mail}>{email}</a> : email : null}
      </div>
    </>
  )
}

function ReadTime({
  label,
  value,
  hour12,
  className = 'people__time',
}: {
  label: string
  value: TalentRow['call']
  hour12: boolean
  className?: string
}) {
  return (
    <div role="cell" className={className}>
      <span className="people__label" aria-hidden="true">
        {label}
      </span>
      <span className="time">{formatCall(value, { hour12 })}</span>
    </div>
  )
}

export function Talent({ doc, contacts, hour12 }: SectionProps): JSX.Element | null {
  const ed = useEditor()
  if (ed) return <TalentEditor ed={ed} />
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
            {hasContacts ? (
              <>
                <div role="columnheader" className="te-phone-only">
                  Contact
                </div>
                <div role="columnheader" className="te-wide-only">
                  Phone
                </div>
                <div role="columnheader" className="te-wide-only">
                  Email
                </div>
              </>
            ) : null}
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
                <ReadTime label="Pickup" value={person.pickup} hour12={hour12} />
                <ReadTime label="Call" value={person.call} hour12={hour12} />
                <ReadTime label="Set" value={person.set} hour12={hour12} />
                {contact ? (
                  <div role="cell" className="people__contact te-phone-only">
                    <ContactActions name={person.name} phone={contact.phone} email={contact.email} />
                  </div>
                ) : null}
                {hasContacts ? <ContactText phone={contact?.phone} email={contact?.email} /> : null}
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function StatusSelect({
  value,
  onChange,
  label,
}: {
  value: string
  onChange: (value: string) => void
  label: string
}): JSX.Element {
  const options = value === '' || STATUSES.includes(value) ? STATUSES : [...STATUSES, value]
  return (
    <select className="te-select" aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">None</option>
      {options.map((status) => (
        <option key={status} value={status}>
          {status}
        </option>
      ))}
    </select>
  )
}

// The stored phone is trimmed on every change, which would swallow typed spaces, so the input keeps a draft until it blurs.
function ContactInput({
  value,
  label,
  onCommit,
}: {
  value: string
  label: string
  onCommit: (value: string) => void
}): JSX.Element {
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <div onBlur={() => setDraft(null)}>
      <TextField
        value={draft ?? value}
        label={label}
        maxLength={120}
        onChange={(next) => {
          setDraft(next)
          onCommit(next)
        }}
      />
    </div>
  )
}

function Stack({ caption, children }: { caption: string; children: JSX.Element }): JSX.Element {
  return (
    <div className="te-stack">
      <span className="te-stack__caption" aria-hidden="true">
        {caption}
      </span>
      {children}
    </div>
  )
}

function TalentEditor({ ed }: { ed: EditorContextValue }): JSX.Element {
  const { sheet, dispatch, hour12 } = ed
  const { talent, hidden } = sheet.doc
  const isHidden = hidden.includes('talent')
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = talent.find((person) => person.id === editingId)

  const update = (id: string, patch: Partial<Omit<TalentRow, 'id'>>) =>
    dispatch({ type: 'updateRow', section: 'talent', id, patch })
  const setContact = (id: string, next: { phone?: string; email?: string }) =>
    dispatch({ type: 'setContact', personId: id, contact: { ...sheet.private[id], ...next } })
  const move = (id: string, delta: -1 | 1) => dispatch({ type: 'moveRow', section: 'talent', id, delta })
  const remove = (id: string) => {
    setEditingId(null)
    dispatch({ type: 'removeRow', section: 'talent', id })
  }
  const toggle = () => dispatch({ type: 'toggleHidden', section: 'talent' })

  return (
    <section className="sheet-section talent" aria-labelledby="talent-title">
      <SectionBar id="talent-title" title="Talent" count={talent.length} hidden={isHidden} onToggleHidden={toggle} />
      {isHidden ? (
        <div className="no-print">
          <HiddenNotice name="Talent" onShow={toggle} />
        </div>
      ) : null}
      {talent.length > 0 ? (
        <div
          className={isHidden ? 'people people--editing te-hidden-table' : 'people people--editing'}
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
              <div role="columnheader" className="te-wide-only">
                Phone
              </div>
              <div role="columnheader" className="te-wide-only">
                Email
              </div>
              <div role="columnheader" className="te-wide-only no-print">
                Tools
              </div>
            </div>
          </div>
          <div className="people__body" role="rowgroup">
            {talent.map((person, index) => {
              const contact = sheet.private[person.id]
              return (
                <div key={person.id} role="row" className="people__row ed-row">
                  <div role="cell" className="people__name te-phone-only">
                    {person.name}
                  </div>
                  <div role="cell" className="people__sub te-phone-only">
                    {person.character}
                  </div>
                  <div role="cell" className="people__status te-phone-only">
                    <span className="chip">{person.status}</span>
                  </div>
                  <ReadTime label="Pickup" value={person.pickup} hour12={hour12} className="people__time te-phone-only" />
                  <ReadTime label="Call" value={person.call} hour12={hour12} className="people__time te-phone-only" />
                  <ReadTime label="Set" value={person.set} hour12={hour12} className="people__time te-phone-only" />
                  <button
                    type="button"
                    className="ed-btn te-edit-button te-phone-only no-print"
                    aria-label={`Edit ${person.name}`}
                    onClick={() => setEditingId(person.id)}
                  >
                    Edit
                  </button>

                  <div role="cell" className="te-wide-only">
                    <TextField
                      value={person.name}
                      label={`Name of ${person.name}`}
                      required
                      maxLength={120}
                      onChange={(name) => update(person.id, { name })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only">
                    <TextField
                      value={person.character}
                      label={`Character of ${person.name}`}
                      required
                      maxLength={120}
                      onChange={(character) => update(person.id, { character })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only">
                    <StatusSelect
                      value={person.status}
                      label={`Status of ${person.name}`}
                      onChange={(status) => update(person.id, { status })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only">
                    <TimeField
                      value={person.pickup}
                      hour12={hour12}
                      label={`Pickup for ${person.name}`}
                      allowOnCall={false}
                      onChange={(pickup) => update(person.id, { pickup })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only">
                    <TimeField
                      value={person.call}
                      hour12={hour12}
                      label={`Call for ${person.name}`}
                      allowNone={false}
                      onChange={(call) => update(person.id, { call })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only">
                    <TimeField
                      value={person.set}
                      hour12={hour12}
                      label={`Set for ${person.name}`}
                      allowNone={false}
                      onChange={(set) => update(person.id, { set })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only">
                    <ContactInput
                      value={contact?.phone ?? ''}
                      label={`Phone of ${person.name}`}
                      onCommit={(phone) => setContact(person.id, { phone })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only">
                    <ContactInput
                      value={contact?.email ?? ''}
                      label={`Email of ${person.name}`}
                      onCommit={(email) => setContact(person.id, { email })}
                    />
                  </div>
                  <div role="cell" className="te-wide-only no-print">
                    <RowTools
                      index={index}
                      count={talent.length}
                      label={person.name}
                      onMove={(delta) => move(person.id, delta)}
                      onDragMove={(delta) => dispatch(dragMoveAction('talent', person.id, delta))}
                      onRemove={() => remove(person.id)}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ) : null}
      <p className="te-legend no-print">{LEGEND}</p>
      {talent.length < LIST_LIMITS.talent ? (
        <div className="te-add no-print">
          <AddRow
            label="Add talent"
            onClick={() => dispatch({ type: 'addRow', section: 'talent', row: blankRow('talent', sheet) })}
          />
        </div>
      ) : null}

      <EditSheet open={editing !== undefined} onClose={() => setEditingId(null)} title={editing?.name ?? 'Talent'}>
        {editing ? (
          <>
            <Stack caption="Name">
              <TextField
                value={editing.name}
                label="Name"
                required
                maxLength={120}
                onChange={(name) => update(editing.id, { name })}
              />
            </Stack>
            <Stack caption="Character">
              <TextField
                value={editing.character}
                label="Character"
                required
                maxLength={120}
                onChange={(character) => update(editing.id, { character })}
              />
            </Stack>
            <Stack caption="Status">
              <StatusSelect value={editing.status} label="Status" onChange={(status) => update(editing.id, { status })} />
            </Stack>
            <p className="te-legend">{LEGEND}</p>
            <Stack caption="Pickup">
              <TimeField
                value={editing.pickup}
                hour12={hour12}
                label="Pickup"
                allowOnCall={false}
                onChange={(pickup) => update(editing.id, { pickup })}
              />
            </Stack>
            <Stack caption="Call">
              <TimeField
                value={editing.call}
                hour12={hour12}
                label="Call"
                allowNone={false}
                onChange={(call) => update(editing.id, { call })}
              />
            </Stack>
            <Stack caption="Set">
              <TimeField
                value={editing.set}
                hour12={hour12}
                label="Set"
                allowNone={false}
                onChange={(set) => update(editing.id, { set })}
              />
            </Stack>
            <Stack caption="Phone">
              <ContactInput
                value={sheet.private[editing.id]?.phone ?? ''}
                label="Phone"
                onCommit={(phone) => setContact(editing.id, { phone })}
              />
            </Stack>
            <Stack caption="Email">
              <ContactInput
                value={sheet.private[editing.id]?.email ?? ''}
                label="Email"
                onCommit={(email) => setContact(editing.id, { email })}
              />
            </Stack>
            <div className="te-sheet-tools">
              <RowTools
                index={talent.findIndex((p) => p.id === editing.id)}
                count={talent.length}
                label={editing.name}
                onMove={(delta) => move(editing.id, delta)}
                onRemove={() => remove(editing.id)}
              />
              <button type="button" className="ed-btn ed-btn--danger" onClick={() => remove(editing.id)}>
                Remove
              </button>
            </div>
          </>
        ) : null}
      </EditSheet>
    </section>
  )
}
