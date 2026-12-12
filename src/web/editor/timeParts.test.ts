import { describe, expect, it } from 'vitest'
import type { Call } from '../../core/call'
import { callToParts, partsToCall, stepHour, stepMinute, type TimeParts } from './timeParts'

const t = (m: number): Call => ({ k: 't', m })

describe('callToParts', () => {
  it('reads midnight as 12:00 AM and noon as 12:00 PM', () => {
    expect(callToParts(t(0), true)).toEqual({ kind: 't', hour: 12, minute: 0, pm: false, nextDay: false })
    expect(callToParts(t(720), true)).toEqual({ kind: 't', hour: 12, minute: 0, pm: true, nextDay: false })
  })
  it('reads ordinary times and minute zero', () => {
    expect(callToParts(t(510), true)).toMatchObject({ hour: 8, minute: 30, pm: false })
    expect(callToParts(t(780), true)).toMatchObject({ hour: 1, minute: 0, pm: true })
    expect(callToParts(t(59), true)).toMatchObject({ hour: 12, minute: 59, pm: false })
  })
  it('reads 24-hour mode', () => {
    expect(callToParts(t(0), false)).toMatchObject({ hour: 0, minute: 0 })
    expect(callToParts(t(1439), false)).toMatchObject({ hour: 23, minute: 59, pm: true })
  })
  it('flags the next day', () => {
    expect(callToParts(t(1500), true)).toEqual({ kind: 't', hour: 1, minute: 0, pm: false, nextDay: true })
    expect(callToParts(t(2879), false)).toMatchObject({ hour: 23, minute: 59, nextDay: true })
  })
  it('keeps the kind for on call and no call, with a default face', () => {
    expect(callToParts({ k: 'oc' }, true)).toMatchObject({ kind: 'oc', hour: 8, minute: 0, pm: false })
    expect(callToParts({ k: '-' }, false)).toMatchObject({ kind: '-', hour: 8 })
  })
})

describe('partsToCall', () => {
  it('round-trips every minute of both days in both modes', () => {
    for (const hour12 of [true, false]) {
      for (let m = 0; m <= 2879; m++) {
        expect(partsToCall(callToParts(t(m), hour12), hour12)).toEqual(t(m))
      }
    }
  })
  it('handles 12 AM and 12 PM explicitly', () => {
    const base: TimeParts = { kind: 't', hour: 12, minute: 0, pm: false, nextDay: false }
    expect(partsToCall(base, true)).toEqual(t(0))
    expect(partsToCall({ ...base, pm: true }, true)).toEqual(t(720))
    expect(partsToCall({ ...base, hour: 1, minute: 5, pm: true }, true)).toEqual(t(785))
  })
  it('adds a day for next day and never exceeds the schema range', () => {
    expect(partsToCall({ kind: 't', hour: 6, minute: 30, pm: false, nextDay: true }, true)).toEqual(t(1830))
    expect(partsToCall({ kind: 't', hour: 23, minute: 59, pm: true, nextDay: true }, false)).toEqual(t(2879))
    expect(partsToCall({ kind: 't', hour: 99, minute: 99, pm: true, nextDay: true }, false)).toEqual(t(2879))
  })
  it('returns the kind for on call and no call', () => {
    expect(partsToCall(callToParts({ k: 'oc' }, true), true)).toEqual({ k: 'oc' })
    expect(partsToCall(callToParts({ k: '-' }, false), false)).toEqual({ k: '-' })
  })
})

describe('stepping', () => {
  const face = (hour: number, minute = 0): TimeParts => ({ kind: 't', hour, minute, pm: false, nextDay: false })
  it('wraps the hour 12 to 1 and 1 to 12 in 12-hour mode', () => {
    expect(stepHour(face(12), 1, true).hour).toBe(1)
    expect(stepHour(face(1), -1, true).hour).toBe(12)
    expect(stepHour(face(8), 1, true).hour).toBe(9)
  })
  it('wraps 23 to 0 and 0 to 23 in 24-hour mode', () => {
    expect(stepHour(face(23), 1, false).hour).toBe(0)
    expect(stepHour(face(0), -1, false).hour).toBe(23)
  })
  it('turns an on-call value into a time when stepped', () => {
    expect(stepHour({ ...face(8), kind: 'oc' }, 1, true).kind).toBe('t')
    expect(stepMinute({ ...face(8), kind: '-' }, 1).kind).toBe('t')
  })
  it('steps minutes by 5, snapping and wrapping without moving the hour', () => {
    expect(stepMinute(face(8, 0), 1).minute).toBe(5)
    expect(stepMinute(face(8, 7), 1).minute).toBe(10)
    expect(stepMinute(face(8, 7), -1).minute).toBe(5)
    expect(stepMinute(face(8, 5), -1).minute).toBe(0)
    expect(stepMinute(face(8, 0), -1).minute).toBe(55)
    expect(stepMinute(face(8, 55), 1)).toMatchObject({ minute: 0, hour: 8 })
    expect(stepMinute(face(8, 58), 1).minute).toBe(0)
  })
})
