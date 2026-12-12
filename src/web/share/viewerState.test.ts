import { describe, expect, it } from 'vitest'
import {
  MAX_BACKOFF_MS,
  POLL_MS,
  connectionReducer,
  initialConnection,
  liveStatus,
  pollDelay,
  shouldPoll,
  type ViewerState,
} from './viewerState'

describe('pollDelay', () => {
  it('polls every five seconds, then backs off and caps', () => {
    expect(POLL_MS).toBe(5_000)
    expect(pollDelay(0)).toBe(5_000)
    expect(pollDelay(1)).toBe(10_000)
    expect(pollDelay(2)).toBe(20_000)
    expect(pollDelay(3)).toBe(40_000)
    expect(pollDelay(4)).toBe(MAX_BACKOFF_MS)
    expect(pollDelay(500)).toBe(MAX_BACKOFF_MS)
    expect(pollDelay(-3)).toBe(5_000)
  })
})

describe('connection and status', () => {
  it('counts failures in a row and resets on any answer', () => {
    let c = connectionReducer(initialConnection, { type: 'ok', at: 1000 })
    c = connectionReducer(c, { type: 'fail', at: 2000 })
    c = connectionReducer(c, { type: 'fail', at: 3000 })
    expect(c).toEqual({ failures: 2, lastOkAt: 1000 })
    expect(connectionReducer(c, { type: 'ok', at: 4000 })).toEqual({ failures: 0, lastOkAt: 4000 })
  })

  it('words the status', () => {
    const ok = { failures: 0, lastOkAt: 10_000 }
    expect(liveStatus(initialConnection, 0)).toEqual({ offline: false, text: 'Updating' })
    expect(liveStatus(ok, 12_000)).toEqual({ offline: false, text: 'Updated just now' })
    expect(liveStatus(ok, 40_000)).toEqual({ offline: false, text: 'Updated 30 s ago' })
    expect(liveStatus(ok, 190_000)).toEqual({ offline: false, text: 'Updated 3 min ago' })
    expect(liveStatus({ failures: 1, lastOkAt: 10_000 }, 70_000)).toEqual({ offline: true, text: 'Offline, last updated 1 min ago' })
    expect(liveStatus({ failures: 1, lastOkAt: null }, 0)).toEqual({ offline: true, text: 'Offline' })
    expect(liveStatus(ok, 12_000, false).offline).toBe(true)
  })

  it('polls only while ready and visible', () => {
    const ready = { status: 'ready' } as ViewerState
    expect(shouldPoll(ready, true)).toBe(true)
    expect(shouldPoll(ready, false)).toBe(false)
    expect(shouldPoll({ status: 'loading' }, true)).toBe(false)
    expect(shouldPoll({ status: 'error', kind: 'not_found' }, true)).toBe(false)
  })
})
