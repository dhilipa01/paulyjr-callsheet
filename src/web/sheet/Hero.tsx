import { useId, useState } from 'react'
import type { JSX } from 'react'
import { formatCall, sortByCall } from '../../core/time'
import { AddRow, LIST_LIMITS, NumberField, RowTools, TextField, TimeField, blankRow, useEditor } from '../editor'
import type { EditAction } from '../editor'
import { Chevron } from './ContactActions'
import type { SectionProps } from './contract'
import { HeroBadge } from './HeroBadge'
import { telHref } from './links'
import { longDate } from './titles'
import { SunTimes, Weather } from './Weather'

type DocPatch = Extract<EditAction, { type: 'setDoc' }>['patch']

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

function isRealIso(text: string): boolean {
  if (!ISO_DATE.test(text)) return false
  const [y, m, d] = text.split('-').map(Number)
  const date = new Date(Date.UTC(y ?? 0, (m ?? 1) - 1, d ?? 1))
  return date.getUTCFullYear() === y && date.getUTCMonth() === (m ?? 1) - 1 && date.getUTCDate() === d
}

function DateField({ value, onCommit }: { value: string; onCommit: (iso: string) => void }) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <div className="ed-field hero-block__date-field">
      <label htmlFor={id} className="ed-field__label">
        Date
      </label>
      <input
        id={id}
        type="date"
        className="ed-field__control"
        value={draft ?? value}
        onChange={(e) => {
          setDraft(e.target.value)
          if (isRealIso(e.target.value)) onCommit(e.target.value)
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  )
}

function KeyTimesView({ doc, hour12 }: Pick<SectionProps, 'doc' | 'hour12'>) {
  if (doc.keyTimes.length === 0) return null
  const rows = sortByCall(doc.keyTimes, (k) => k.call)
  return (
    <dl className="hero-block__times" aria-label="Key times">
      {rows.map((k) => (
        <div className="hero-block__time-row" key={k.id}>
          <dt>{k.label}</dt>
          <dd>
            <span className="time">{formatCall(k.call, { hour12 })}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

function KeyTimesEditor({ doc, hour12 }: Pick<SectionProps, 'doc' | 'hour12'>) {
  const ed = useEditor()
  if (!ed) return null
  const { dispatch, sheet } = ed
  return (
    <div className="hero-block__times hero-block__times--edit no-print">
      <h2 className="hero-block__times-title">
        Key times <span className="muted">({doc.keyTimes.length} total)</span>
      </h2>
      <ul className="hero-block__time-list">
        {doc.keyTimes.map((k, index) => (
          <li className="hero-block__time-edit" key={k.id}>
            <TextField
              label="Key time label"
              value={k.label}
              required
              maxLength={120}
              onChange={(label) => dispatch({ type: 'updateRow', section: 'keyTimes', id: k.id, patch: { label } })}
            />
            <TimeField
              label={k.label}
              value={k.call}
              hour12={hour12}
              allowNone={false}
              allowOnCall={false}
              onChange={(call) => dispatch({ type: 'updateRow', section: 'keyTimes', id: k.id, patch: { call } })}
            />
            <RowTools
              label={k.label}
              index={index}
              count={doc.keyTimes.length}
              onMove={(delta) => dispatch({ type: 'moveRow', section: 'keyTimes', id: k.id, delta })}
              onRemove={() => dispatch({ type: 'removeRow', section: 'keyTimes', id: k.id })}
            />
          </li>
        ))}
      </ul>
      {doc.keyTimes.length < LIST_LIMITS.keyTimes ? (
        <AddRow
          label="Add time"
          onClick={() => dispatch({ type: 'addRow', section: 'keyTimes', row: blankRow('keyTimes', sheet) })}
        />
      ) : null}
    </div>
  )
}

function Contacts({ doc, contacts }: Pick<SectionProps, 'doc' | 'contacts'>) {
  const people = doc.crew.filter((person) => person.hero === true)
  if (people.length === 0) return null
  return (
    <ul className="hero-block__contacts" aria-label="Key contacts">
      {people.map((person) => {
        const phone = contacts?.[person.id]?.phone
        const href = phone ? telHref(phone) : null
        return (
          <li key={person.id}>
            <span className="muted">{person.position}</span>
            <span>{person.name}</span>
            {href && phone ? (
              <a className="num" href={href}>
                {phone}
              </a>
            ) : null}
          </li>
        )
      })}
    </ul>
  )
}

function SheetSettings({ draft }: { draft: boolean }) {
  const ed = useEditor()
  const [open, setOpen] = useState(false)
  const panel = useId()
  const check = useId()
  if (!ed) return null
  return (
    <div className="hero-block__settings no-print">
      <button
        type="button"
        className="hero-block__settings-toggle"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((v) => !v)}
      >
        Sheet settings
        <Chevron />
      </button>
      {open ? (
        <div id={panel} className="hero-block__settings-body">
          <input
            id={check}
            type="checkbox"
            checked={draft}
            onChange={(e) => ed.dispatch({ type: 'setDoc', patch: { draft: e.target.checked } })}
          />
          <label htmlFor={check}>Draft (prints a DRAFT watermark on every page)</label>
        </div>
      ) : null}
    </div>
  )
}

export function Hero({ doc, contacts, hour12 }: SectionProps): JSX.Element {
  const ed = useEditor()
  const patchDoc = (patch: DocPatch) => ed?.dispatch({ type: 'setDoc', patch })

  if (!ed) {
    return (
      <header className="hero-block">
        <div className="hero-block__side hero-block__side--start">
          <p className="hero-block__issuer">{doc.issuer}</p>
          <Contacts doc={doc} contacts={contacts} />
        </div>
        <div className="hero-block__centre">
          <div className="hero-block__title">
            <HeroBadge title={doc.title} />
            <h1>{doc.title}</h1>
            {doc.subtitle ? <p className="muted">{doc.subtitle}</p> : null}
          </div>
          <div className="hero-block__call">
            <p className="hero-block__call-label">General call</p>
            <p className="hero-block__call-time time">{formatCall(doc.generalCall, { hour12 })}</p>
          </div>
          {doc.note ? <p className="hero-block__note">{doc.note}</p> : null}
        </div>
        <div className="hero-block__side hero-block__side--end">
          <p className="hero-block__day muted">
            Day {doc.dayNo} of {doc.dayTotal}
          </p>
          <p className="hero-block__date">{longDate(doc.date)}</p>
          <div className="hero-block__weather">
            <Weather doc={doc} />
            <SunTimes doc={doc} hour12={hour12} />
          </div>
          <KeyTimesView doc={doc} hour12={hour12} />
        </div>
      </header>
    )
  }

  return (
    <header className="hero-block hero-block--edit">
      <div className="hero-block__side hero-block__side--start">
        <div className="hero-block__issuer no-print">
          <TextField
            label="Production company, also the watermark"
            showLabel
            value={doc.issuer}
            required
            maxLength={120}
            onChange={(issuer) => patchDoc({ issuer })}
          />
        </div>
        <Contacts doc={doc} contacts={contacts} />
      </div>
      <div className="hero-block__centre">
        <div className="hero-block__title">
          <HeroBadge title={doc.title} />
          <div className="hero-block__title-fields no-print">
            <TextField
              label="Title"
              showLabel
              value={doc.title}
              required
              maxLength={120}
              onChange={(title) => patchDoc({ title })}
            />
            <TextField
              label="Subtitle"
              showLabel
              value={doc.subtitle ?? ''}
              maxLength={160}
              onChange={(v) => patchDoc({ subtitle: v === '' ? undefined : v })}
            />
          </div>
        </div>
        <div className="hero-block__call">
          <p className="hero-block__call-label">General call</p>
          <div className="hero-block__call-time no-print">
            <TimeField
              label="General call"
              value={doc.generalCall}
              hour12={hour12}
              allowNone={false}
              allowOnCall={false}
              onChange={(generalCall) => patchDoc({ generalCall })}
            />
          </div>
        </div>
        <div className="hero-block__note-field no-print">
          <TextField
            label="Note for everyone"
            showLabel
            multiline
            maxLength={2000}
            value={doc.note ?? ''}
            placeholder="Note for the whole crew"
            onChange={(v) => patchDoc({ note: v === '' ? undefined : v })}
          />
        </div>
      </div>
      <div className="hero-block__side hero-block__side--end">
        <div className="hero-block__day no-print">
          <span className="hero-block__day-word">Day</span>
          <NumberField label="Day" value={doc.dayNo} min={1} max={999} onChange={(dayNo) => patchDoc({ dayNo })} />
          <span className="hero-block__day-word">of</span>
          <NumberField label="of" value={doc.dayTotal} min={1} max={999} onChange={(dayTotal) => patchDoc({ dayTotal })} />
        </div>
        <div className="hero-block__date no-print">
          <DateField value={doc.date} onCommit={(date) => patchDoc({ date })} />
        </div>
        <div className="hero-block__weather">
          <Weather doc={doc} />
          <SunTimes doc={doc} hour12={hour12} />
        </div>
        <KeyTimesEditor doc={doc} hour12={hour12} />
      </div>
      <SheetSettings draft={doc.draft} />
    </header>
  )
}
