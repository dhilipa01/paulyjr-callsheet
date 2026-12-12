import { clockParts } from '../../core/time'
import type { Call } from '../../core/call'

const DAY = 1440
const MAX = 2879

// The picker edits a clock face. `hour` is 1 to 12 in 12-hour mode and 0 to 23 in 24-hour mode.
// `kind` keeps whether the call is a time at all; the other fields then hold the face the spinners show.
export type TimeParts = {
  kind: Call['k']
  hour: number
  minute: number
  pm: boolean
  nextDay: boolean
}

const DEFAULT_HOUR24 = 8

export function callToParts(call: Call, hour12: boolean): TimeParts {
  const { hour24, minute, dayOffset } = call.k === 't' ? clockParts(call.m) : { hour24: DEFAULT_HOUR24, minute: 0, dayOffset: 0 }
  const hour = hour12 ? hour24 % 12 || 12 : hour24
  return { kind: call.k, hour, minute, pm: hour24 >= 12, nextDay: dayOffset > 0 }
}

export function partsToCall(parts: TimeParts, hour12: boolean): Call {
  if (parts.kind === 'oc') return { k: 'oc' }
  if (parts.kind === '-') return { k: '-' }
  const hour24 = hour12 ? (parts.hour % 12) + (parts.pm ? 12 : 0) : parts.hour
  const m = hour24 * 60 + parts.minute + (parts.nextDay ? DAY : 0)
  return { k: 't', m: Math.min(MAX, Math.max(0, m)) }
}

export const hourRange = (hour12: boolean): { min: number; max: number } => (hour12 ? { min: 1, max: 12 } : { min: 0, max: 23 })

// Hours wrap: 12 to 1 in 12-hour mode, 23 to 0 in 24-hour mode. AM or PM is left alone.
export function stepHour(parts: TimeParts, delta: -1 | 1, hour12: boolean): TimeParts {
  const { min, max } = hourRange(hour12)
  const size = max - min + 1
  const hour = ((parts.hour - min + delta + size) % size) + min
  return { ...parts, kind: 't', hour }
}

// Buttons move by 5 and snap to a multiple of 5 first, so 7 goes up to 10 and down to 5. They wrap without touching the hour.
export function stepMinute(parts: TimeParts, delta: -1 | 1): TimeParts {
  const step = 5
  const snapped = delta === 1 ? (Math.floor(parts.minute / step) + 1) * step : (Math.ceil(parts.minute / step) - 1) * step
  return { ...parts, kind: 't', minute: ((snapped % 60) + 60) % 60 }
}

export const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n))
