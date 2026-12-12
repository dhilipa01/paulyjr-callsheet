import { DEFAULT_OFFSET_MINUTES } from '../../core/sun'

export type PlaceHit = { name: string; address: string; lat: number; lon: number }
export type PlaceSearchResult =
  | { ok: true; results: PlaceHit[]; attribution: string }
  | { ok: false; reason: 'unavailable' | 'busy' | 'invalid' }

export type Forecast = { hi: number; lo: number; sym?: string; fetchedAt: string; credit: string }
export type ForecastResult =
  | { ok: true; forecast: Forecast }
  | { ok: false; reason: 'horizon' | 'unavailable' }

export const FORECAST_DAYS = 9
const DAY_MS = 24 * 60 * 60 * 1000

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export function parsePlaces(body: unknown): PlaceSearchResult {
  if (!isRecord(body) || !Array.isArray(body.results)) return { ok: false, reason: 'unavailable' }
  const results: PlaceHit[] = []
  for (const r of body.results) {
    if (isRecord(r) && typeof r.name === 'string' && typeof r.address === 'string' && isNum(r.lat) && isNum(r.lon)) {
      results.push({ name: r.name, address: r.address, lat: r.lat, lon: r.lon })
    }
  }
  const attribution = typeof body.attribution === 'string' ? body.attribution : '© OpenStreetMap contributors'
  return { ok: true, results, attribution }
}

export function parseForecast(body: unknown): ForecastResult {
  if (!isRecord(body)) return { ok: false, reason: 'unavailable' }
  if (body.unavailable === true) return { ok: false, reason: body.reason === 'horizon' || body.reason === 'past' ? 'horizon' : 'unavailable' }
  if (!isNum(body.hi) || !isNum(body.lo) || typeof body.fetchedAt !== 'string') return { ok: false, reason: 'unavailable' }
  return {
    ok: true,
    forecast: {
      hi: body.hi,
      lo: body.lo,
      ...(typeof body.sym === 'string' ? { sym: body.sym } : {}),
      fetchedAt: body.fetchedAt,
      credit: typeof body.credit === 'string' ? body.credit : 'Based on data from MET Norway',
    },
  }
}

/** Runs only when the user presses the Search button: the policy forbids search-as-you-type. */
export async function searchPlaces(query: string, signal?: AbortSignal): Promise<PlaceSearchResult> {
  try {
    const res = await fetch(`/api/places?q=${encodeURIComponent(query)}`, { signal })
    if (res.status === 400) return { ok: false, reason: 'invalid' }
    if (res.status === 429) return { ok: false, reason: 'busy' }
    if (!res.ok) return { ok: false, reason: 'unavailable' }
    return parsePlaces(await res.json())
  } catch {
    return { ok: false, reason: 'unavailable' }
  }
}

export async function fetchForecast(lat: number, lon: number, date: string, signal?: AbortSignal): Promise<ForecastResult> {
  try {
    const q = `lat=${lat}&lon=${lon}&date=${encodeURIComponent(date)}`
    const res = await fetch(`/api/weather?${q}`, { signal })
    if (res.status === 404 || res.status === 503) return parseForecast(await res.json())
    if (!res.ok) return { ok: false, reason: 'unavailable' }
    return parseForecast(await res.json())
  } catch {
    return { ok: false, reason: 'unavailable' }
  }
}

/** True when the date is today or within the next nine days in the default time zone. */
export function withinForecastWindow(date: string, nowMs: number = Date.now(), offsetMinutes: number = DEFAULT_OFFSET_MINUTES): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false
  const day = (ms: number) => new Date(ms + offsetMinutes * 60_000).toISOString().slice(0, 10)
  return date >= day(nowMs) && date <= day(nowMs + FORECAST_DAYS * DAY_MS)
}
