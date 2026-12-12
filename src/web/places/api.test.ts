import { describe, expect, it } from 'vitest'
import { parseForecast, parsePlaces, withinForecastWindow } from './api'

const NOW = Date.parse('2026-03-16T00:30:00Z')

describe('places client', () => {
  it('keeps only well-formed places', () => {
    const out = parsePlaces({
      results: [{ name: 'A', address: 'B', lat: 1, lon: 2, extra: 1 }, { name: 'bad' }],
      attribution: '© OpenStreetMap contributors',
    })
    expect(out).toEqual({ ok: true, results: [{ name: 'A', address: 'B', lat: 1, lon: 2 }], attribution: '© OpenStreetMap contributors' })
    expect(parsePlaces({ unavailable: true }).ok).toBe(false)
  })
  it('reads a forecast, and an unavailable answer', () => {
    expect(parseForecast({ hi: 33, lo: 24, sym: 'rain', fetchedAt: 'x', credit: 'c' })).toEqual({
      ok: true,
      forecast: { hi: 33, lo: 24, sym: 'rain', fetchedAt: 'x', credit: 'c' },
    })
    expect(parseForecast({ unavailable: true, reason: 'horizon' })).toEqual({ ok: false, reason: 'horizon' })
    expect(parseForecast({ unavailable: true, reason: 'upstream' })).toEqual({ ok: false, reason: 'unavailable' })
    expect(parseForecast('no')).toEqual({ ok: false, reason: 'unavailable' })
  })
  it('knows the forecast window', () => {
    expect(withinForecastWindow('2026-03-16', NOW)).toBe(true)
    expect(withinForecastWindow('2026-03-25', NOW)).toBe(true)
    expect(withinForecastWindow('2026-03-26', NOW)).toBe(false)
    expect(withinForecastWindow('2026-03-15', NOW)).toBe(false)
    expect(withinForecastWindow('nope', NOW)).toBe(false)
  })
})
