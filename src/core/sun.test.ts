import { describe, expect, it } from 'vitest'
import { sunTimes } from './sun.js'

// Reference values come from an independent method: the "sunrise equation" (mean solar noon, solar
// anomaly, equation of the centre, ecliptic longitude, solar transit, hour angle at -0.833 degrees),
// not the NOAA series used in sun.ts. Worked in a throwaway script, minutes after local midnight (IST).
//   Kochi 9.9312 N 76.2673 E, 2026-03-16: rise 06:32.9 (392.9), set 18:37.0 (1117.0)
//   Seed location 10.2262 N 76.3698 E, 2026-03-16: rise about 06:32.9, set about 18:36.9
//   Delhi 28.6139 N 77.209 E, 2026-06-21: rise 05:25.0 (325.0), set 19:23.0 (1163.0)
//   Delhi, 2026-12-21: rise 07:10.6 (430.6), set 17:29.7 (1049.7)
// Published almanac figures for Kochi in mid March (about 06:33 and 18:37) agree.
const TOLERANCE = 2

function near(actual: number | undefined, expected: number) {
  expect(Math.abs((actual ?? Number.NaN) - expected)).toBeLessThanOrEqual(TOLERANCE)
}

describe('sunTimes', () => {
  it('matches the reference for Kochi', () => {
    const t = sunTimes('2026-03-16', 9.9312, 76.2673)
    near(t?.sunrise, 392.9)
    near(t?.sunset, 1117)
  })
  it('matches the reference for the sample location', () => {
    const t = sunTimes('2026-03-16', 10.2262, 76.3698)
    near(t?.sunrise, 392.9)
    near(t?.sunset, 1117)
  })
  it('matches in the long days of June and the short days of December', () => {
    const june = sunTimes('2026-06-21', 28.6139, 77.209)
    near(june?.sunrise, 325)
    near(june?.sunset, 1163)
    const dec = sunTimes('2026-12-21', 28.6139, 77.209)
    near(dec?.sunrise, 430.6)
    near(dec?.sunset, 1049.7)
  })
  it('honours the offset parameter', () => {
    const utc = sunTimes('2026-03-16', 9.9312, 76.2673, 0)
    const ist = sunTimes('2026-03-16', 9.9312, 76.2673)
    expect((ist?.sunrise ?? 0) - (utc?.sunrise ?? 0)).toBe(330)
  })
  it('wraps into one day', () => {
    const t = sunTimes('2026-03-16', 9.9312, 76.2673, -600)
    expect(t?.sunrise).toBeGreaterThanOrEqual(0)
    expect(t?.sunset).toBeLessThan(1440)
  })
  it('is null in polar night and polar day', () => {
    expect(sunTimes('2026-12-21', 78.2, 15.6)).toBeNull()
    expect(sunTimes('2026-06-21', 78.2, 15.6)).toBeNull()
  })
  it('is null for bad input', () => {
    expect(sunTimes('2026-02-30', 10, 76)).toBeNull()
    expect(sunTimes('16/03/2026', 10, 76)).toBeNull()
    expect(sunTimes('2026-03-16', 91, 76)).toBeNull()
    expect(sunTimes('2026-03-16', Number.NaN, 76)).toBeNull()
  })
})
