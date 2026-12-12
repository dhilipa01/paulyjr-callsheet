import './Editor.css'
import { useEffect, useId, useLayoutEffect, useRef, useState, type HTMLAttributes } from 'react'
import { clamp } from './timeParts'

type TextFieldProps = {
  value: string
  onChange: (value: string) => void
  label: string
  multiline?: boolean
  maxLength?: number
  required?: boolean
  placeholder?: string
  /** Show the label above the control instead of hiding it from sighted users. */
  showLabel?: boolean
  inputMode?: HTMLAttributes<HTMLElement>['inputMode']
}

export function TextField({ value, onChange, label, multiline, maxLength, required, placeholder, inputMode, showLabel }: TextFieldProps) {
  const id = useId()
  const area = useRef<HTMLTextAreaElement>(null)
  const lastGood = useRef(value)
  useEffect(() => {
    if (value.trim() !== '') lastGood.current = value
  }, [value])

  // Grow with the text; the CSS also asks the browser to size to content where it can.
  useLayoutEffect(() => {
    const el = area.current
    if (!el) return
    el.style.blockSize = 'auto'
    el.style.blockSize = `${el.scrollHeight}px`
  }, [value, multiline])

  const common = {
    id,
    value,
    maxLength,
    required,
    placeholder,
    inputMode,
    className: 'ed-field__control',
    onChange: (e: { target: { value: string } }) => onChange(e.target.value),
    onBlur: () => {
      if (required && value.trim() === '') onChange(lastGood.current)
    },
  }

  return (
    <div className="ed-field">
      <label htmlFor={id} className={showLabel ? 'ed-field__label' : 'sr-only'}>
        {label}
      </label>
      {multiline ? <textarea ref={area} rows={1} {...common} /> : <input type="text" {...common} />}
    </div>
  )
}

type NumberFieldProps = {
  value: number
  onChange: (value: number) => void
  label: string
  min?: number
  max?: number
  showLabel?: boolean
}

export function NumberField({ value, onChange, label, min = 1, max = 999, showLabel }: NumberFieldProps) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  return (
    <div className="ed-field ed-field--number">
      <label htmlFor={id} className={showLabel ? 'ed-field__label' : 'sr-only'}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        className="ed-field__control num"
        value={draft ?? String(value)}
        onChange={(e) => {
          const text = e.target.value.replace(/\D/g, '').slice(0, String(max).length)
          setDraft(text)
          const n = Number(text)
          if (text !== '' && n >= min && n <= max) onChange(n)
        }}
        onBlur={() => {
          if (draft !== null && draft !== '') onChange(clamp(Number(draft), min, max))
          setDraft(null)
        }}
      />
    </div>
  )
}
