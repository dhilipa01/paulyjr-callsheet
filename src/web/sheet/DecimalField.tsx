import { useId, useState } from 'react'

type Props = {
  value: number | undefined
  onChange: (value: number | undefined) => void
  label: string
  min: number
  max: number
  /** Decimal places accepted. */
  places?: number
  /** An empty field clears the value (optional data) instead of reverting. */
  clearable?: boolean
  showLabel?: boolean
}

// NumberField is for whole positive numbers; temperatures and map positions need a sign and decimals.
export function DecimalField({ value, onChange, label, min, max, places = 0, clearable = true, showLabel }: Props) {
  const id = useId()
  const [draft, setDraft] = useState<string | null>(null)
  const pattern = new RegExp(`^-?\\d*${places > 0 ? `(\\.\\d{0,${places}})?` : ''}$`)

  return (
    <div className="ed-field ed-field--decimal">
      <label htmlFor={id} className={showLabel ? 'ed-field__label' : 'sr-only'}>
        {label}
      </label>
      <input
        id={id}
        type="text"
        inputMode={min < 0 ? 'text' : 'decimal'}
        autoComplete="off"
        className="ed-field__control num"
        value={draft ?? (value === undefined ? '' : String(value))}
        onChange={(e) => {
          const text = e.target.value
          if (!pattern.test(text)) return
          setDraft(text)
          if (text === '' && clearable) onChange(undefined)
          const n = Number(text)
          if (text !== '' && text !== '-' && text !== '.' && n >= min && n <= max) onChange(n)
        }}
        onBlur={() => setDraft(null)}
      />
    </div>
  )
}
