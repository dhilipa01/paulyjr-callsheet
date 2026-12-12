import './Editor.css'
import { useId, useState } from 'react'
import type { Call } from '../../core/call'
import { formatCall } from '../../core/time'
import { ChevronIcon, ArrowDownIcon, ArrowUpIcon } from './icons'
import { callToParts, clamp, hourRange, partsToCall, stepHour, stepMinute, type TimeParts } from './timeParts'
import { useModal } from './useModal'

export { callToParts, partsToCall } from './timeParts'
export type { TimeParts } from './timeParts'

type TimeFieldProps = {
  value: Call
  onChange: (call: Call) => void
  hour12: boolean
  label: string
  allowNone?: boolean
  allowOnCall?: boolean
}

export function TimeField({ value, onChange, hour12, label, allowNone = true, allowOnCall = true }: TimeFieldProps) {
  const [open, setOpen] = useState(false)
  const text = formatCall(value, { hour12 })
  return (
    <>
      <button type="button" className="ed-time" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span className="sr-only">{label}: </span>
        <span className="time" aria-hidden={value.k === 't' ? undefined : true}>
          {text}
        </span>
        {value.k === 't' ? null : <span className="sr-only">{value.k === 'oc' ? 'On call' : 'No call'}</span>}
        <ChevronIcon up={open} />
      </button>
      {open ? (
        <TimePicker
          value={value}
          onChange={onChange}
          hour12={hour12}
          label={label}
          allowNone={allowNone}
          allowOnCall={allowOnCall}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

type TimePickerProps = Omit<TimeFieldProps, 'allowNone' | 'allowOnCall'> & {
  allowNone: boolean
  allowOnCall: boolean
  onClose: () => void
}

// The dialog is its own component so that it mounts, and opens, only while it is wanted.
export function TimePicker({ value, onChange, hour12, label, allowNone, allowOnCall, onClose }: TimePickerProps) {
  const titleId = useId()
  const modal = useModal(onClose)
  const parts = callToParts(value, hour12)
  const apply = (next: TimeParts) => onChange(partsToCall(next, hour12))
  const { min, max } = hourRange(hour12)

  return (
    <dialog {...modal} className="ed-dialog ed-timepop" aria-labelledby={titleId}>
      <div className="ed-dialog__body">
        <h2 id={titleId} className="ed-dialog__title">
          {label}
        </h2>
        <div className={parts.kind === 't' ? 'ed-spinners' : 'ed-spinners ed-spinners--off'}>
          <Spinner
            name="hour"
            display={String(parts.hour)}
            min={min}
            max={max}
            onStep={(d) => apply(stepHour(parts, d, hour12))}
            onType={(n) => apply({ ...parts, kind: 't', hour: n })}
          />
          <span className="ed-spinners__colon num" aria-hidden="true">
            :
          </span>
          <Spinner
            name="minute"
            display={String(parts.minute).padStart(2, '0')}
            min={0}
            max={59}
            onStep={(d) => apply(stepMinute(parts, d))}
            onType={(n) => apply({ ...parts, kind: 't', minute: n })}
          />
          {hour12 ? (
            <button
              type="button"
              className="ed-btn ed-spinners__period"
              aria-label={`AM or PM, now ${parts.pm ? 'PM' : 'AM'}. Press to change`}
              onClick={() => apply({ ...parts, kind: 't', pm: !parts.pm })}
            >
              {parts.pm ? 'PM' : 'AM'}
            </button>
          ) : null}
        </div>
        <label className="ed-check">
          <input type="checkbox" checked={parts.nextDay} onChange={(e) => apply({ ...parts, kind: 't', nextDay: e.target.checked })} />
          Next day
        </label>
        <div className="ed-dialog__actions">
          {allowNone ? (
            <button type="button" className="ed-btn" aria-pressed={value.k === '-'} onClick={() => onChange({ k: '-' })}>
              No call
            </button>
          ) : null}
          {allowOnCall ? (
            <button type="button" className="ed-btn" aria-pressed={value.k === 'oc'} onClick={() => onChange({ k: 'oc' })}>
              On call
            </button>
          ) : null}
          <button type="button" className="ed-btn ed-btn--primary" onClick={() => modal.ref.current?.close()}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  )
}

type SpinnerProps = {
  name: 'hour' | 'minute'
  display: string
  min: number
  max: number
  onStep: (delta: -1 | 1) => void
  onType: (n: number) => void
}

function Spinner({ name, display, min, max, onStep, onType }: SpinnerProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const caption = name === 'hour' ? 'Hour' : 'Minute'
  return (
    <div className="ed-spin" role="group" aria-label={caption}>
      <button type="button" className="ed-btn ed-btn--icon" aria-label={`Increase ${name}`} onClick={() => onStep(1)}>
        <ArrowUpIcon />
      </button>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className="ed-spin__input time"
        aria-label={caption}
        value={draft ?? display}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          const text = e.target.value.replace(/\D/g, '').slice(0, 2)
          setDraft(text)
          if (text !== '') onType(clamp(Number(text), min, max))
        }}
        onBlur={() => setDraft(null)}
      />
      <button type="button" className="ed-btn ed-btn--icon" aria-label={`Decrease ${name}`} onClick={() => onStep(-1)}>
        <ArrowDownIcon />
      </button>
      <span className="ed-spin__caption" aria-hidden="true">
        {caption}
      </span>
    </div>
  )
}
