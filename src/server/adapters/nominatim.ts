import { z } from 'zod'
import { UpstreamError } from './metNorway.js'
import { createThrottle } from './throttle.js'

export const DEFAULT_GEOCODER_URL = 'https://nominatim.openstreetmap.org'
export const DEFAULT_GEOCODER_USER_AGENT = 'paulyjr-callsheet/0.1 (set MET_USER_AGENT to your app name and contact)'

export type GeoHit = { name: string; address: string; lat: number; lon: number }

/** The port the places route depends on; tests give it a fake. Throws UpstreamError on failure. */
export type GeocoderPort = {
  search(query: string, countrycodes?: string): Promise<GeoHit[]>
}

const hitSchema = z.array(
  z.object({
    display_name: z.string().max(600),
    name: z.string().max(200).optional(),
    lat: z.string().max(32),
    lon: z.string().max(32),
  }),
)

const round4 = (n: number) => Math.round(n * 1e4) / 1e4

export function parseNominatim(body: unknown): GeoHit[] {
  const parsed = hitSchema.safeParse(body)
  if (!parsed.success) throw new UpstreamError('Unexpected place shape')
  const hits: GeoHit[] = []
  for (const item of parsed.data) {
    const lat = Number(item.lat)
    const lon = Number(item.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) continue
    const first = item.display_name.split(',')[0]?.trim()
    const name = (item.name?.trim() || first || item.display_name).slice(0, 120)
    hits.push({ name, address: item.display_name.slice(0, 300), lat: round4(lat), lon: round4(lon) })
  }
  return hits
}

export function createNominatim(
  options: { fetchImpl?: typeof fetch; baseUrl?: string; userAgent?: string; throttle?: ReturnType<typeof createThrottle> } = {},
): GeocoderPort {
  const doFetch = options.fetchImpl ?? fetch
  // One queue for the whole process: the public service allows one request a second.
  const throttle = options.throttle ?? createThrottle(1100)
  return {
    async search(query, countrycodes) {
      const base = (options.baseUrl ?? process.env.GEOCODER_URL?.trim() ?? DEFAULT_GEOCODER_URL) || DEFAULT_GEOCODER_URL
      const userAgent =
        options.userAgent ?? process.env.MET_USER_AGENT?.trim() ?? DEFAULT_GEOCODER_USER_AGENT
      const url = new URL('search', base.endsWith('/') ? base : `${base}/`)
      url.searchParams.set('q', query)
      url.searchParams.set('format', 'jsonv2')
      url.searchParams.set('limit', '5')
      if (countrycodes) url.searchParams.set('countrycodes', countrycodes)
      if (!(await throttle.wait())) throw new UpstreamError('Place search is busy')
      let res: Response
      try {
        res = await doFetch(url, { headers: { 'user-agent': userAgent, accept: 'application/json' }, signal: AbortSignal.timeout(8000) })
      } catch {
        throw new UpstreamError('Place request failed')
      }
      if (!res.ok) throw new UpstreamError(`Place service answered ${res.status}`, res.status === 403 || res.status === 429)
      const text = await res.text()
      if (text.length > 1_000_000) throw new UpstreamError('Place answer too large')
      try {
        return parseNominatim(JSON.parse(text))
      } catch (err) {
        throw err instanceof UpstreamError ? err : new UpstreamError('Place answer was not JSON')
      }
    },
  }
}
