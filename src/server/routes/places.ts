import { Hono } from 'hono'
import { z } from 'zod'
import { createNominatim } from '../adapters/nominatim.js'
import type { GeoHit, GeocoderPort } from '../adapters/nominatim.js'
import { createRateLimiter } from '../rateLimit.js'

export const PLACES_ATTRIBUTION = '© OpenStreetMap contributors'
const DAY_MS = 24 * 60 * 60 * 1000
const MAX_CACHE = 500

const querySchema = z.object({
  q: z
    .string()
    .transform((s) => s.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(2).max(120)),
  countrycodes: z
    .string()
    .regex(/^[a-z]{2}(,[a-z]{2}){0,4}$/i)
    .transform((s) => s.toLowerCase())
    .optional(),
})

const unavailable = (reason: 'busy' | 'upstream') => ({ unavailable: true as const, reason, attribution: PLACES_ATTRIBUTION })

export function placeRoutes(
  geocoder: GeocoderPort = createNominatim(),
  options: { now?: () => number; limit?: number } = {},
): Hono {
  const app = new Hono()
  const now = options.now ?? Date.now
  const limiter = createRateLimiter(options.limit ?? 30, 60 * 60 * 1000)
  const cache = new Map<string, { at: number; hits: GeoHit[] }>()
  // Identical in-flight searches share one upstream call.
  const inflight = new Map<string, Promise<GeoHit[]>>()

  app.get('/', async (c) => {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    if (!limiter.allow(ip)) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many searches, try later' } }, 429)
    }
    const parsed = querySchema.safeParse({ q: c.req.query('q') ?? '', countrycodes: c.req.query('countrycodes') })
    if (!parsed.success) {
      return c.json({ error: { code: 'invalid', message: 'Invalid input', issues: [] } }, 400)
    }
    const { q, countrycodes } = parsed.data
    const key = `${q.toLowerCase()}|${countrycodes ?? ''}`

    const hit = cache.get(key)
    if (hit && now() - hit.at < DAY_MS) {
      c.header('Cache-Control', 'public, s-maxage=86400')
      return c.json({ results: hit.hits, attribution: PLACES_ATTRIBUTION })
    }
    try {
      let pending = inflight.get(key)
      if (!pending) {
        pending = geocoder.search(q, countrycodes).finally(() => inflight.delete(key))
        inflight.set(key, pending)
      }
      const hits = await pending
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value as string)
      cache.set(key, { at: now(), hits })
      c.header('Cache-Control', 'public, s-maxage=86400')
      return c.json({ results: hits, attribution: PLACES_ATTRIBUTION })
    } catch (err) {
      console.error('places: upstream failed', err instanceof Error ? err.name : 'unknown')
      return c.json(unavailable('upstream'), 503)
    }
  })

  return app
}
