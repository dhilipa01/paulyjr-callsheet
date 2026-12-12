// Sunrise and sunset from the NOAA solar equations (the general solar position calculations
// behind the NOAA solar calculator). Own implementation, no library.

export const DEFAULT_OFFSET_MINUTES = 330 // Asia/Kolkata, UTC+05:30, no daylight saving

export type SunTimes = {
  /** Minutes after local midnight, 0 to 1439, rounded to the nearest minute. */
  sunrise: number
  sunset: number
}

const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI

// Julian day at 00:00 UT of a calendar date (Gregorian).
function julianDay(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12)
  const yy = y + 4800 - a
  const mm = m + 12 * a - 3
  const jdn =
    d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045
  return jdn - 0.5
}

function solar(jd: number): { eqTime: number; decl: number } {
  const t = (jd - 2451545) / 36525
  const l0 = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360
  const m = 357.52911 + t * (35999.05029 - 0.0001537 * t)
  const e = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const mr = rad(m)
  const c =
    Math.sin(mr) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * mr) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * mr) * 0.000289
  const omega = 125.04 - 1934.136 * t
  const lambda = l0 + c - 0.00569 - 0.00478 * Math.sin(rad(omega))
  const eps0 = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
  const eps = eps0 + 0.00256 * Math.cos(rad(omega))
  const decl = Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda)))
  const y = Math.tan(rad(eps / 2)) ** 2
  const l0r = rad(l0)
  const eqTime =
    4 *
    deg(
      y * Math.sin(2 * l0r) -
        2 * e * Math.sin(mr) +
        4 * e * y * Math.sin(mr) * Math.cos(2 * l0r) -
        0.5 * y * y * Math.sin(4 * l0r) -
        1.25 * e * e * Math.sin(2 * mr),
    )
  return { eqTime, decl }
}

// Minutes after 00:00 UT for the sunrise (-1) or sunset (+1), or null when the sun does not cross the horizon.
function eventUt(jd0: number, lat: number, lon: number, sign: 1 | -1, guess: number): number | null {
  const { eqTime, decl } = solar(jd0 + guess / 1440)
  const cosHa = Math.cos(rad(90.833)) / (Math.cos(rad(lat)) * Math.cos(decl)) - Math.tan(rad(lat)) * Math.tan(decl)
  if (cosHa < -1 || cosHa > 1) return null
  const ha = deg(Math.acos(cosHa))
  return 720 - 4 * (lon - sign * ha) - eqTime
}

/**
 * Sunrise and sunset on an ISO date at a position. `offsetMinutes` is the local time zone's offset
 * from UTC (default Asia/Kolkata). Null for a bad date, or in polar day or night.
 */
export function sunTimes(
  isoDate: string,
  lat: number,
  lon: number,
  offsetMinutes: number = DEFAULT_OFFSET_MINUTES,
): SunTimes | null {
  const match = isoDate.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!match || !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const check = new Date(Date.UTC(y, m - 1, d))
  if (check.getUTCMonth() !== m - 1 || check.getUTCDate() !== d) return null
  const jd0 = julianDay(y, m, d)

  const find = (sign: 1 | -1): number | null => {
    // First pass near solar noon, then once more at the first estimate for accuracy.
    const first = eventUt(jd0, lat, lon, sign, 720 - 4 * lon)
    if (first === null) return null
    return eventUt(jd0, lat, lon, sign, first)
  }
  const rise = find(-1)
  const set = find(1)
  if (rise === null || set === null) return null
  const local = (ut: number) => ((Math.round(ut + offsetMinutes) % 1440) + 1440) % 1440
  return { sunrise: local(rise), sunset: local(set) }
}
