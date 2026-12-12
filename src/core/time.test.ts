import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Call } from './call.js'
import { clockParts, compareCalls, formatCall, sortByCall } from './time.js'

const t = (m: number): Call => ({ k: 't', m })
const oc: Call = { k: 'oc' }
const none: Call = { k: '-' }

describe('compareCalls', () => {
  it('orders times before on call before none', () => {
    expect(compareCalls(t(2879), oc)).toBeLessThan(0)
    expect(compareCalls(oc, none)).toBeLessThan(0)
    expect(compareCalls(t(0), none)).toBeLessThan(0)
    expect(compareCalls(none, oc)).toBeGreaterThan(0)
    expect(compareCalls(oc, t(0))).toBeGreaterThan(0)
  })

  it('orders two times by minutes ascending', () => {
    expect(compareCalls(t(450), t(540))).toBeLessThan(0)
    expect(compareCalls(t(540), t(450))).toBeGreaterThan(0)
    expect(compareCalls(t(450), t(450))).toBe(0)
  })

  it('treats equal kinds without a key as equal', () => {
    expect(compareCalls(oc, oc)).toBe(0)
    expect(compareCalls(none, none)).toBe(0)
  })

  it('sorts a mixed list into time, on call, none order', () => {
    const sorted = sortByCall([none, oc, t(600), t(60)], (c) => c)
    expect(sorted).toEqual([t(60), t(600), oc, none])
  })

  it('sorts after-midnight times after earlier times but before on call', () => {
    const sorted = sortByCall([oc, t(1500), t(1439), t(1050)], (c) => c)
    expect(sorted).toEqual([t(1050), t(1439), t(1500), oc])
  })
})

describe('sortByCall', () => {
  it('is stable for ties', () => {
    const items = [
      { id: 'a', call: t(600) },
      { id: 'b', call: oc },
      { id: 'c', call: t(600) },
      { id: 'd', call: oc },
      { id: 'e', call: t(600) },
    ]
    expect(sortByCall(items, (i) => i.call).map((i) => i.id)).toEqual(['a', 'c', 'e', 'b', 'd'])
  })

  it('does not mutate the input and returns a new array', () => {
    const input = [t(900), t(100), oc]
    const copy = [...input]
    const out = sortByCall(input, (c) => c)
    expect(input).toEqual(copy)
    expect(out).not.toBe(input)
  })

  it('sorts objects by the selected call', () => {
    const items = [
      { name: 'late', call: t(1500) },
      { name: 'none', call: none },
      { name: 'early', call: t(300) },
    ]
    expect(sortByCall(items, (i) => i.call).map((i) => i.name)).toEqual(['early', 'late', 'none'])
  })

  it('orders the seed schedule rows by time with O/C last', () => {
    const seed = JSON.parse(
      readFileSync(new URL('../../examples/seed.json', import.meta.url), 'utf8'),
    ) as { sheet: { doc: { scenes: { id: string; call: Call }[] } } }
    const rows = seed.sheet.doc.scenes
    const sorted = sortByCall(rows, (r) => r.call)
    expect(sorted.map((r) => r.id)).toEqual(['n1', 's31b', 'n2', 'n3', 'n4'])
    expect(formatCall(sorted.at(-1)!.call, { hour12: true })).toBe('O/C')
    const times = sorted.slice(0, -1).map((r) => (r.call.k === 't' ? r.call.m : -1))
    expect(times).toEqual([...times].sort((a, b) => a - b))
  })
})

describe('clockParts', () => {
  it('splits minutes into hour, minute and day offset', () => {
    expect(clockParts(0)).toEqual({ hour24: 0, minute: 0, dayOffset: 0 })
    expect(clockParts(450)).toEqual({ hour24: 7, minute: 30, dayOffset: 0 })
    expect(clockParts(1439)).toEqual({ hour24: 23, minute: 59, dayOffset: 0 })
    expect(clockParts(1440)).toEqual({ hour24: 0, minute: 0, dayOffset: 1 })
    expect(clockParts(1500)).toEqual({ hour24: 1, minute: 0, dayOffset: 1 })
    expect(clockParts(2879)).toEqual({ hour24: 23, minute: 59, dayOffset: 1 })
  })

  it('throws a RangeError outside 0 to 2879 or for non-integers', () => {
    expect(() => clockParts(-1)).toThrow(RangeError)
    expect(() => clockParts(2880)).toThrow(RangeError)
    expect(() => clockParts(1.5)).toThrow(RangeError)
    expect(() => clockParts(Number.NaN)).toThrow(RangeError)
  })
})

describe('formatCall', () => {
  const h12 = { hour12: true }
  const h24 = { hour12: false }

  it('formats 12-hour edge cases', () => {
    expect(formatCall(t(0), h12)).toBe('12:00 AM')
    expect(formatCall(t(450), h12)).toBe('7:30 AM')
    expect(formatCall(t(719), h12)).toBe('11:59 AM')
    expect(formatCall(t(720), h12)).toBe('12:00 PM')
    expect(formatCall(t(779), h12)).toBe('12:59 PM')
    expect(formatCall(t(780), h12)).toBe('1:00 PM')
    expect(formatCall(t(785), h12)).toBe('1:05 PM')
    expect(formatCall(t(1439), h12)).toBe('11:59 PM')
    expect(formatCall(t(1500), h12)).toBe('1:00 AM +1')
    expect(formatCall(t(2879), h12)).toBe('11:59 PM +1')
  })

  it('formats 24-hour times', () => {
    expect(formatCall(t(0), h24)).toBe('00:00')
    expect(formatCall(t(450), h24)).toBe('07:30')
    expect(formatCall(t(785), h24)).toBe('13:05')
    expect(formatCall(t(1439), h24)).toBe('23:59')
    expect(formatCall(t(1500), h24)).toBe('01:00 +1')
  })

  it('appends the day offset only after midnight', () => {
    expect(formatCall(t(1439), h12)).not.toContain('+')
    expect(formatCall(t(1440), h24)).toBe('00:00 +1')
  })

  it('formats on call and none', () => {
    expect(formatCall(oc, h12)).toBe('O/C')
    expect(formatCall(oc, h24)).toBe('O/C')
    expect(formatCall(none, h12)).toBe('-')
    expect(formatCall(none, h24)).toBe('-')
  })
})
