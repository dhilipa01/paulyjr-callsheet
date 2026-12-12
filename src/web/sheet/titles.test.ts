import { describe, expect, it } from 'vitest'
import { longDate, sheetTitle } from './titles'

const base = { title: 'Bethlehem Kudumba Unit', dayNo: 1, dayTotal: 2, date: '2026-03-16' }

describe('longDate', () => {
  it('adds the weekday', () => {
    expect(longDate('2026-03-16')).toBe('Mon 16 Mar 2026')
    expect(longDate('2026-01-02')).toBe('Fri 2 Jan 2026')
    expect(longDate('2026-12-31')).toBe('Thu 31 Dec 2026')
  })
  it('returns the input when it is not a date', () => {
    expect(longDate('soon')).toBe('soon')
    expect(longDate('2026-13-01')).toBe('2026-13-01')
  })
})

describe('sheetTitle', () => {
  it('formats the sample', () => {
    expect(sheetTitle(base)).toBe('Bethlehem Kudumba Unit · Day 1 of 2 · 16 Mar 2026')
  })
  it('strips a leading zero from the day', () => {
    expect(sheetTitle({ ...base, date: '2026-03-05' })).toBe('Bethlehem Kudumba Unit · Day 1 of 2 · 5 Mar 2026')
  })
  it('handles December', () => {
    expect(sheetTitle({ ...base, dayNo: 2, date: '2026-12-31' })).toBe(
      'Bethlehem Kudumba Unit · Day 2 of 2 · 31 Dec 2026',
    )
  })
  it('leaves special characters unchanged', () => {
    expect(sheetTitle({ ...base, title: 'A & B <"Café">' })).toContain('A & B <"Café"> · Day 1')
  })
})
