import { z } from 'zod'

export const DEFAULT_MET_USER_AGENT = 'paulyjr-callsheet/0.1 (set MET_USER_AGENT to your app name and contact)'
const MET_URL = 'https://api.met.no/weatherapi/locationforecast/2.0/compact'
const MAX_BODY_CHARS = 4_000_000

export type ForecastPoint = { time: string; temp: number; symbol?: string }

export type ForecastResult =
  | { kind: 'ok'; points: ForecastPoint[]; expires?: number; lastModified?: string }
  | { kind: 'notModified'; expires?: number }

/** The port the weather route depends on; tests give it a fake. Throws UpstreamError on failure. */
export type ForecastPort = {
  fetch(lat: string, lon: string, ifModifiedSince?: string): Promise<ForecastResult>
}

export class UpstreamError extends Error {
  /** True when the upstream asked us to stop (403, 429), so the caller backs off. */
  readonly backOff: boolean
  constructor(message: string, backOff = false) {
    super(message)
    this.name = 'UpstreamError'
    this.backOff = backOff
  }
}

const symbolOf = z.object({ summary: z.object({ symbol_code: z.string().max(60) }) }).optional()
const metSchema = z.object({
  properties: z.object({
    timeseries: z
      .array(
        z.object({
          time: z.string().max(40),
          data: z.object({
            instant: z.object({ details: z.object({ air_temperature: z.number().optional() }) }),
            next_1_hours: symbolOf,
            next_6_hours: symbolOf,
            next_12_hours: symbolOf,
          }),
        }),
      )
      .max(500),
  }),
})

/** Keeps only the time, the temperature and one symbol per step; the rest of the body is dropped. */
export function parseMet(body: unknown): ForecastPoint[] {
  const parsed = metSchema.safeParse(body)
  if (!parsed.success) throw new UpstreamError('Unexpected forecast shape')
  const points: ForecastPoint[] = []
  for (const step of parsed.data.properties.timeseries) {
    const temp = step.data.instant.details.air_temperature
    if (temp === undefined || Number.isNaN(Date.parse(step.time))) continue
    const code =
      step.data.next_1_hours?.summary.symbol_code ??
      step.data.next_6_hours?.summary.symbol_code ??
      step.data.next_12_hours?.summary.symbol_code
    points.push(code ? { time: step.time, temp, symbol: code } : { time: step.time, temp })
  }
  return points
}

/** MET symbol codes (clearsky_day, lightrainshowers_night, ...) onto the sheet's four symbols. */
export function mapSymbol(code: string | undefined): string | undefined {
  if (!code) return undefined
  const base = code.replace(/_(day|night|polartwilight)$/, '')
  if (base === 'clearsky' || base === 'fair') return 'clear'
  if (base === 'partlycloudy') return 'partlycloudy'
  if (/rain|shower|drizzle|sleet|thunder/.test(base)) return 'rain'
  if (base === 'cloudy' || base === 'fog' || base.includes('snow')) return 'cloudy'
  return undefined
}

export function createMetForecast(options: { fetchImpl?: typeof fetch; userAgent?: string } = {}): ForecastPort {
  const doFetch = options.fetchImpl ?? fetch
  return {
    async fetch(lat, lon, ifModifiedSince) {
      const userAgent = options.userAgent ?? process.env.MET_USER_AGENT?.trim() ?? DEFAULT_MET_USER_AGENT
      const headers: Record<string, string> = { 'user-agent': userAgent, accept: 'application/json' }
      if (ifModifiedSince) headers['if-modified-since'] = ifModifiedSince
      let res: Response
      try {
        res = await doFetch(`${MET_URL}?lat=${lat}&lon=${lon}`, { headers, signal: AbortSignal.timeout(8000) })
      } catch {
        throw new UpstreamError('Forecast request failed')
      }
      const expiresHeader = res.headers.get('expires')
      const expires = expiresHeader ? Date.parse(expiresHeader) : Number.NaN
      const expiry = Number.isNaN(expires) ? undefined : expires
      if (res.status === 304) return { kind: 'notModified', expires: expiry }
      if (res.status === 403 || res.status === 429) throw new UpstreamError('Forecast service refused', true)
      if (!res.ok) throw new UpstreamError(`Forecast service answered ${res.status}`)
      const text = await res.text()
      if (text.length > MAX_BODY_CHARS) throw new UpstreamError('Forecast too large')
      let json: unknown
      try {
        json = JSON.parse(text)
      } catch {
        throw new UpstreamError('Forecast was not JSON')
      }
      return {
        kind: 'ok',
        points: parseMet(json),
        expires: expiry,
        lastModified: res.headers.get('last-modified') ?? undefined,
      }
    },
  }
}
