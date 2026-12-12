import { Hono } from 'hono'
import type { Context } from 'hono'
import { z } from 'zod'
import { createMetForecast, mapSymbol, UpstreamError } from '../adapters/metNorway.js'
import type { ForecastPoint, ForecastPort } from '../adapters/metNorway.js'
import { DEFAULT_OFFSET_MINUTES } from '../../core/sun.js'
import { createRateLimiter } from '../rateLimit.js'

export const WEATHER_CREDIT = 'Based on data from MET Norway'
const HOUR_MS = 60 * 60 * 1000
// Outside the Nordic region MET asks for no identical request within three hours.
const MIN_FRESH_MS = 3 * HOUR_MS
const BACK_OFF_MS = 30 * 60 * 1000
const MAX_CACHE = 200
const HORIZON_DAYS = 9

const coord = (limit: number) =>
  z
    .string()
    .regex(/^-?\d{1,3}(\.\d{1,12})?$/)
    .transform(Number)
    .pipe(z.number().min(-limit).max(limit))

const querySchema = z.object({
  lat: coord(90),
  lon: coord(180),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  offset: z
    .string()
    .regex(/^-?\d{1,4}$/)
    .transform(Number)
    .pipe(z.number().int().min(-840).max(840))
    .optional(),
})

// Truncated, never rounded: MET rejects more than four decimals, and the cache key shares them.
const truncate4 = (n: number) => (Math.trunc(n * 1e4) / 1e4).toFixed(4).replace(/^-0\.0000$/, '0.0000')

const localDate = (ms: number, offsetMinutes: number) => new Date(ms + offsetMinutes * 60_000).toISOString().slice(0, 10)

type Entry = { points: ForecastPoint[]; expires: number; lastModified?: string; fetchedAt: number }

export function summarise(points: ForecastPoint[], date: string, offsetMinutes: number) {
  const day = points.filter((p) => localDate(Date.parse(p.time), offsetMinutes) === date)
  if (day.length === 0) return null
  const temps = day.map((p) => p.temp)
  // The symbol nearest local noon stands for the day.
  const noon = Date.parse(`${date}T12:00:00Z`) - offsetMinutes * 60_000
  const withSymbol = day.filter((p) => mapSymbol(p.symbol))
  const pick = withSymbol.reduce<ForecastPoint | undefined>(
    (best, p) => (!best || Math.abs(Date.parse(p.time) - noon) < Math.abs(Date.parse(best.time) - noon) ? p : best),
    undefined,
  )
  return {
    hi: Math.round(Math.max(...temps)),
    lo: Math.round(Math.min(...temps)),
    sym: mapSymbol(pick?.symbol),
  }
}

export function weatherRoutes(
  source: ForecastPort = createMetForecast(),
  options: { now?: () => number; limit?: number } = {},
): Hono {
  const app = new Hono()
  const now = options.now ?? Date.now
  const limiter = createRateLimiter(options.limit ?? 60, 60 * 60 * 1000)
  const cache = new Map<string, Entry>()
  let blockedUntil = 0

  const unavailable = (c: Context, reason: 'horizon' | 'past' | 'upstream', status: 404 | 503) =>
    c.json({ unavailable: true, reason }, status)

  async function load(lat: string, lon: string): Promise<Entry> {
    const key = `${lat},${lon}`
    const cached = cache.get(key)
    if (cached && now() < cached.expires) return cached
    if (now() < blockedUntil) throw new UpstreamError('Backing off', true)
    try {
      const result = await source.fetch(lat, lon, cached?.lastModified)
      const floor = now() + MIN_FRESH_MS
      const expires = Math.max(result.expires ?? 0, floor)
      let entry: Entry
      if (result.kind === 'notModified' && cached) {
        entry = { ...cached, expires }
      } else if (result.kind === 'ok') {
        entry = { points: result.points, expires, lastModified: result.lastModified, fetchedAt: now() }
      } else {
        throw new UpstreamError('Unexpected not-modified answer')
      }
      if (!cache.has(key) && cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string)
      cache.set(key, entry)
      return entry
    } catch (err) {
      if (err instanceof UpstreamError && err.backOff) blockedUntil = now() + BACK_OFF_MS
      throw err
    }
  }

  app.get('/', async (c) => {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    if (!limiter.allow(ip)) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many requests, try later' } }, 429)
    }
    const parsed = querySchema.safeParse({
      lat: c.req.query('lat') ?? '',
      lon: c.req.query('lon') ?? '',
      date: c.req.query('date') ?? '',
      offset: c.req.query('offset'),
    })
    if (!parsed.success) {
      return c.json({ error: { code: 'invalid', message: 'Invalid input', issues: [] } }, 400)
    }
    const { lat, lon, date } = parsed.data
    const offset = parsed.data.offset ?? DEFAULT_OFFSET_MINUTES
    if (Number.isNaN(Date.parse(`${date}T00:00:00Z`))) {
      return c.json({ error: { code: 'invalid', message: 'Invalid input', issues: [] } }, 400)
    }
    const today = localDate(now(), offset)
    if (date < today) return unavailable(c, 'past', 404)
    const last = localDate(now() + HORIZON_DAYS * 24 * HOUR_MS, offset)
    if (date > last) return unavailable(c, 'horizon', 404)

    try {
      const entry = await load(truncate4(lat), truncate4(lon))
      const day = summarise(entry.points, date, offset)
      if (!day) return unavailable(c, 'horizon', 404)
      c.header('Cache-Control', 'public, max-age=600')
      return c.json({
        hi: day.hi,
        lo: day.lo,
        ...(day.sym ? { sym: day.sym } : {}),
        src: 'met',
        fetchedAt: new Date(entry.fetchedAt).toISOString(),
        credit: WEATHER_CREDIT,
      })
    } catch (err) {
      console.error('weather: upstream failed', err instanceof Error ? err.name : 'unknown')
      return unavailable(c, 'upstream', 503)
    }
  })

  return app
}
