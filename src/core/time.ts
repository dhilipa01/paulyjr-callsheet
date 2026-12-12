import type { Call } from './call.js'

const MINUTES_PER_DAY = 1440
const MAX_MINUTES = 2879

const kindRank: Record<Call['k'], number> = { t: 0, oc: 1, '-': 2 }

export function compareCalls(a: Call, b: Call): number {
  if (a.k === 't' && b.k === 't') return a.m - b.m
  return kindRank[a.k] - kindRank[b.k]
}

export function sortByCall<T>(items: readonly T[], getCall: (item: T) => Call): T[] {
  // Array.prototype.sort is stable, and the copy leaves the input untouched.
  return [...items].sort((x, y) => compareCalls(getCall(x), getCall(y)))
}

export function clockParts(m: number): { hour24: number; minute: number; dayOffset: number } {
  if (!Number.isInteger(m) || m < 0 || m > MAX_MINUTES) {
    throw new RangeError(`Minutes must be an integer from 0 to ${MAX_MINUTES}, got ${m}`)
  }
  const dayMinutes = m % MINUTES_PER_DAY
  return {
    hour24: Math.floor(dayMinutes / 60),
    minute: dayMinutes % 60,
    dayOffset: Math.floor(m / MINUTES_PER_DAY),
  }
}

export function formatCall(call: Call, options: { hour12: boolean }): string {
  if (call.k === 'oc') return 'O/C'
  if (call.k === '-') return '-'
  const { hour24, minute, dayOffset } = clockParts(call.m)
  const mm = String(minute).padStart(2, '0')
  const clock = options.hour12
    ? `${hour24 % 12 === 0 ? 12 : hour24 % 12}:${mm} ${hour24 < 12 ? 'AM' : 'PM'}`
    : `${String(hour24).padStart(2, '0')}:${mm}`
  return dayOffset > 0 ? `${clock} +${dayOffset}` : clock
}
