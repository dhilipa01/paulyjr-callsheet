import { describe, expect, it, vi } from 'vitest'
import { createApp } from './app.js'
import { createMetForecast, mapSymbol, parseMet, UpstreamError } from './adapters/metNorway.js'
import type { ForecastPort, ForecastPoint } from './adapters/metNorway.js'
import { createNominatim, parseNominatim } from './adapters/nominatim.js'
import type { GeocoderPort } from './adapters/nominatim.js'
import { createThrottle } from './adapters/throttle.js'
import { placeRoutes } from './routes/places.js'
import { summarise, weatherRoutes } from './routes/weather.js'

// 2026-03-16 06:00 IST
const NOW = Date.parse('2026-03-16T00:30:00Z')

function points(date: string): ForecastPoint[] {
  // Hourly UTC steps covering one local (IST) day.
  const start = Date.parse(`${date}T00:00:00Z`) - 330 * 60_000
  return Array.from({ length: 24 }, (_, h) => ({
    time: new Date(start + h * 3_600_000).toISOString(),
    temp: 24 + (h >= 6 && h <= 15 ? 9 : 0),
    symbol: h === 6 ? 'partlycloudy_day' : 'rain',
  }))
}

function fakeForecast(overrides: Partial<ForecastPort> = {}) {
  const calls: { lat: string; lon: string; ims?: string }[] = []
  const port: ForecastPort = {
    async fetch(lat, lon, ims) {
      calls.push({ lat, lon, ims })
      return { kind: 'ok', points: [...points('2026-03-16'), ...points('2026-03-17')], lastModified: 'x' }
    },
    ...overrides,
  }
  return { port, calls }
}

describe('weather route', () => {
  const call = (app: ReturnType<typeof weatherRoutes>, q: string, ip = '1.1.1.1') =>
    app.request(`/?${q}`, { headers: { 'x-forwarded-for': ip } })

  it('returns only the needed fields and the credit', async () => {
    const { port, calls } = fakeForecast()
    const app = weatherRoutes(port, { now: () => NOW })
    const res = await call(app, 'lat=9.931234&lon=76.267389&date=2026-03-16')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({
      hi: 33,
      lo: 24,
      sym: 'rain',
      src: 'met',
      fetchedAt: new Date(NOW).toISOString(),
      credit: 'Based on data from MET Norway',
    })
    expect(calls[0]).toMatchObject({ lat: '9.9312', lon: '76.2673' })
  })

  it('caches by truncated coordinates', async () => {
    const { port, calls } = fakeForecast()
    const app = weatherRoutes(port, { now: () => NOW })
    await call(app, 'lat=9.93129&lon=76.26739&date=2026-03-16')
    await call(app, 'lat=9.93121&lon=76.26731&date=2026-03-17')
    expect(calls).toHaveLength(1)
  })

  it('revalidates with If-Modified-Since once stale and keeps the cache on 304', async () => {
    let t = NOW
    const { port, calls } = fakeForecast()
    const original = port.fetch
    let n = 0
    port.fetch = async (lat, lon, ims) => {
      n += 1
      if (n === 2) {
        calls.push({ lat, lon, ims })
        return { kind: 'notModified' }
      }
      return original(lat, lon, ims)
    }
    const app = weatherRoutes(port, { now: () => t })
    await call(app, 'lat=9.9&lon=76.2&date=2026-03-16')
    t += 4 * 3_600_000
    const res = await call(app, 'lat=9.9&lon=76.2&date=2026-03-16')
    expect(res.status).toBe(200)
    expect(calls[1]?.ims).toBe('x')
  })

  it('answers unavailable beyond the horizon without calling upstream', async () => {
    const { port, calls } = fakeForecast()
    const app = weatherRoutes(port, { now: () => NOW })
    const res = await call(app, 'lat=9.9&lon=76.2&date=2026-04-30')
    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ unavailable: true, reason: 'horizon' })
    expect(calls).toHaveLength(0)
    expect((await call(app, 'lat=9.9&lon=76.2&date=2026-03-01')).status).toBe(404)
  })

  it('maps an upstream failure to a safe answer and backs off after a refusal', async () => {
    const port: ForecastPort = {
      fetch: vi.fn(async () => {
        throw new UpstreamError('secret detail', true)
      }),
    }
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = weatherRoutes(port, { now: () => NOW })
    const res = await call(app, 'lat=9.9&lon=76.2&date=2026-03-16')
    expect(res.status).toBe(503)
    expect(await res.text()).toBe('{"unavailable":true,"reason":"upstream"}')
    await call(app, 'lat=9.8&lon=76.2&date=2026-03-16')
    expect(port.fetch).toHaveBeenCalledTimes(1)
  })

  it('validates input', async () => {
    const app = weatherRoutes(fakeForecast().port, { now: () => NOW })
    for (const q of ['', 'lat=abc&lon=1&date=2026-03-16', 'lat=91&lon=1&date=2026-03-16', 'lat=1&lon=1&date=2026-13-45', 'lat=1&lon=1&date=x']) {
      expect((await call(app, q)).status).toBe(400)
    }
  })

  it('rate limits per address', async () => {
    const app = weatherRoutes(fakeForecast().port, { now: () => NOW, limit: 2 })
    const q = 'lat=9.9&lon=76.2&date=2026-03-16'
    await call(app, q)
    await call(app, q)
    expect((await call(app, q)).status).toBe(429)
    expect((await call(app, q, '2.2.2.2')).status).toBe(200)
  })

  it('summarises a local day', () => {
    expect(summarise(points('2026-03-16'), '2026-03-16', 330)).toEqual({ hi: 33, lo: 24, sym: 'rain' })
    expect(summarise(points('2026-03-16'), '2026-03-20', 330)).toBeNull()
  })
})

describe('MET adapter', () => {
  it('maps symbols onto the sheet set', () => {
    expect(mapSymbol('clearsky_day')).toBe('clear')
    expect(mapSymbol('fair_night')).toBe('clear')
    expect(mapSymbol('partlycloudy_day')).toBe('partlycloudy')
    expect(mapSymbol('lightrainshowersandthunder_day')).toBe('rain')
    expect(mapSymbol('fog')).toBe('cloudy')
    expect(mapSymbol('weird')).toBeUndefined()
  })

  it('parses a compact body and drops the rest', () => {
    const body = {
      type: 'Feature',
      geometry: { coordinates: [1, 2, 3] },
      properties: {
        meta: { units: {} },
        timeseries: [
          {
            time: '2026-03-16T00:00:00Z',
            data: { instant: { details: { air_temperature: 25.2, wind_speed: 3 } }, next_1_hours: { summary: { symbol_code: 'clearsky_day' }, details: {} } },
          },
          { time: '2026-03-16T01:00:00Z', data: { instant: { details: {} } } },
        ],
      },
    }
    expect(parseMet(body)).toEqual([{ time: '2026-03-16T00:00:00Z', temp: 25.2, symbol: 'clearsky_day' }])
    expect(() => parseMet({ nope: 1 })).toThrow(UpstreamError)
  })

  it('sends the identifying User-Agent and If-Modified-Since, and reads Expires', async () => {
    const seen: { url: string; headers: Record<string, string> }[] = []
    const fetchImpl = (async (url: string, init: RequestInit) => {
      seen.push({ url, headers: init.headers as Record<string, string> })
      return new Response(JSON.stringify({ properties: { timeseries: [] } }), {
        headers: { expires: 'Mon, 16 Mar 2026 03:00:00 GMT', 'last-modified': 'Mon, 16 Mar 2026 00:00:00 GMT' },
      })
    }) as unknown as typeof fetch
    const met = createMetForecast({ fetchImpl, userAgent: 'TestApp/1 test@example.com' })
    const out = await met.fetch('9.9312', '76.2673', 'Mon, 16 Mar 2026 00:00:00 GMT')
    expect(seen[0]?.url).toContain('lat=9.9312&lon=76.2673')
    expect(seen[0]?.headers['user-agent']).toBe('TestApp/1 test@example.com')
    expect(seen[0]?.headers['if-modified-since']).toBe('Mon, 16 Mar 2026 00:00:00 GMT')
    expect(out).toMatchObject({ kind: 'ok', expires: Date.parse('2026-03-16T03:00:00Z') })
  })

  it('treats 403 as a back-off signal', async () => {
    const fetchImpl = (async () => new Response('no', { status: 403 })) as unknown as typeof fetch
    await expect(createMetForecast({ fetchImpl }).fetch('1.0000', '1.0000')).rejects.toMatchObject({ backOff: true })
  })
})

describe('places route', () => {
  const hit = { name: 'Fort Kochi', address: 'Fort Kochi, Kochi, Kerala, India', lat: 9.9639, lon: 76.2427 }
  const fake = () => {
    const search = vi.fn(async () => [hit])
    return { search, port: { search } as GeocoderPort }
  }
  const call = (app: ReturnType<typeof placeRoutes>, q: string, ip = '1.1.1.1') =>
    app.request(`/?${q}`, { headers: { 'x-forwarded-for': ip } })

  it('returns results with the attribution', async () => {
    const { port } = fake()
    const res = await call(placeRoutes(port), 'q=fort+kochi')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ results: [hit], attribution: '© OpenStreetMap contributors' })
    expect(res.headers.get('cache-control')).toBe('public, s-maxage=86400')
  })

  it('caches identical queries for a day', async () => {
    let t = 0
    const { port, search } = fake()
    const app = placeRoutes(port, { now: () => t })
    await call(app, 'q=Fort%20Kochi')
    await call(app, 'q=fort++kochi')
    expect(search).toHaveBeenCalledTimes(1)
    t += 25 * 3_600_000
    await call(app, 'q=fort+kochi')
    expect(search).toHaveBeenCalledTimes(2)
  })

  it('validates input and passes a country hint', async () => {
    const { port, search } = fake()
    const app = placeRoutes(port)
    expect((await call(app, 'q=a')).status).toBe(400)
    expect((await call(app, 'q=' + 'x'.repeat(121))).status).toBe(400)
    expect((await call(app, 'q=kochi&countrycodes=india')).status).toBe(400)
    expect((await call(app, 'q=kochi&countrycodes=IN')).status).toBe(200)
    expect(search).toHaveBeenCalledWith('kochi', 'in')
  })

  it('maps an upstream failure to a safe answer', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const app = placeRoutes({ search: async () => { throw new UpstreamError('internal') } })
    const res = await call(app, 'q=kochi')
    expect(res.status).toBe(503)
    expect(await res.json()).toEqual({ unavailable: true, reason: 'upstream', attribution: '© OpenStreetMap contributors' })
  })

  it('rate limits per address', async () => {
    const app = placeRoutes(fake().port, { limit: 1 })
    await call(app, 'q=kochi')
    expect((await call(app, 'q=other')).status).toBe(429)
  })

  it('is mounted under /api with injected ports', async () => {
    const app = createApp(null, { geocoder: fake().port, forecast: fakeForecast().port })
    expect((await app.request('/api/places?q=kochi')).status).toBe(200)
    expect((await app.request('/api/places')).status).toBe(400)
  })
})

describe('Nominatim adapter', () => {
  it('parses, rounds to four decimals and drops bad rows', () => {
    const hits = parseNominatim([
      { display_name: 'Fort Kochi, Kochi, Kerala, India', name: 'Fort Kochi', lat: '9.963912345', lon: '76.242712345', extra: 1 },
      { display_name: 'Nowhere', lat: 'x', lon: '1' },
    ])
    expect(hits).toEqual([{ name: 'Fort Kochi', address: 'Fort Kochi, Kochi, Kerala, India', lat: 9.9639, lon: 76.2427 }])
    expect(() => parseNominatim({ nope: true })).toThrow(UpstreamError)
  })

  it('reads the endpoint from configuration and identifies itself', async () => {
    const seen: { url: string; ua: string }[] = []
    const fetchImpl = (async (url: URL, init: RequestInit) => {
      seen.push({ url: url.toString(), ua: (init.headers as Record<string, string>)['user-agent'] ?? '' })
      return new Response('[]')
    }) as unknown as typeof fetch
    const geo = createNominatim({ fetchImpl, baseUrl: 'https://geo.example.org/', userAgent: 'TestApp/1 test@example.com' })
    await geo.search('kochi', 'in')
    expect(seen[0]?.url).toBe('https://geo.example.org/search?q=kochi&format=jsonv2&limit=5&countrycodes=in')
    expect(seen[0]?.ua).toBe('TestApp/1 test@example.com')
  })
})

describe('throttle', () => {
  it('spaces starts at least a gap apart and refuses a long queue', async () => {
    let clock = 0
    const slept: number[] = []
    const throttle = createThrottle(1000, 2, () => clock, async (ms) => {
      slept.push(ms)
      clock += ms
    })
    expect(await throttle.wait()).toBe(true)
    expect(await throttle.wait()).toBe(true)
    expect(await throttle.wait()).toBe(true)
    expect(slept).toEqual([1000, 1000])
  })

  it('refuses callers when too many are waiting', async () => {
    const throttle = createThrottle(1000, 1, () => 0, () => new Promise(() => undefined))
    void throttle.wait()
    void throttle.wait()
    expect(await throttle.wait()).toBe(false)
  })
})
