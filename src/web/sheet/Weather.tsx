import { useEffect, useId, useRef, useState } from 'react'
import { AddRow, useEditor } from '../editor'
import type { Doc } from '../../core/schema'
import { sunTimes } from '../../core/sun'
import { formatCall } from '../../core/time'
import { fetchForecast, withinForecastWindow } from '../places/api'
import type { SectionProps } from './contract'
import { DecimalField } from './DecimalField'

const LABELS: Record<string, string> = {
  clear: 'Clear',
  partlycloudy: 'Partly cloudy',
  cloudy: 'Cloudy',
  rain: 'Rain',
}

const SOURCES = {
  manual: 'Entered by hand',
  met: 'Based on data from MET Norway',
} as const

function Symbol({ sym }: { sym: string }) {
  const common = {
    className: 'weather__icon',
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  const cloud = 'M7 18a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 9.5a4 4 0 0 1 0 8.5Z'
  const rays = 'M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M19 5l-1.5 1.5M5 19l1.5-1.5M19 19l-1.5-1.5'
  switch (sym) {
    case 'clear':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="4" />
          <path d={rays} />
        </svg>
      )
    case 'partlycloudy':
      return (
        <svg {...common}>
          <circle cx="8" cy="8" r="3" />
          <path d="M8 2v1M2 8h1M3.8 3.8l.7.7M12.2 3.8l-.7.7" />
          <path d="M9 20a3.5 3.5 0 0 1-.4-7A5 5 0 0 1 18 14a3 3 0 0 1 0 6Z" />
        </svg>
      )
    case 'cloudy':
      return (
        <svg {...common}>
          <path d={cloud} />
        </svg>
      )
    case 'rain':
      return (
        <svg {...common}>
          <path d="M7 15a4 4 0 0 1-.5-7.97A5.5 5.5 0 0 1 17 6.5a4 4 0 0 1 0 8.5Z" />
          <path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3" />
        </svg>
      )
    default:
      return null
  }
}

type WeatherValue = NonNullable<Doc['weather']>

// The first location with a map position stands for the day's weather and sun.
function position(doc: Pick<Doc, 'locations'>): { lat: number; lon: number } | null {
  for (const loc of doc.locations) if (loc.lat !== undefined && loc.lon !== undefined) return { lat: loc.lat, lon: loc.lon }
  return null
}

type FetchState = { s: 'idle' } | { s: 'loading' } | { s: 'error'; reason: 'horizon' | 'unavailable' } | { s: 'done' }

const FETCH_MESSAGES = {
  horizon: 'No forecast for that date yet (Tbd). Forecasts cover about nine days. Enter the weather by hand.',
  unavailable: 'The forecast service is not available right now (Tbd). Enter the weather by hand; the sheet still saves.',
}

function ForecastFetch({ doc }: { doc: Pick<Doc, 'date' | 'locations'> }) {
  const ed = useEditor()
  const [state, setState] = useState<FetchState>({ s: 'idle' })
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])
  if (!ed) return null
  const where = position(doc)
  if (!where) {
    return <p className="weather__hint">To fetch a forecast, give a location a map position first (Search place does this).</p>
  }
  if (!withinForecastWindow(doc.date)) {
    return <p className="weather__hint">Forecasts cover today and the next nine days. Enter the weather by hand for this date.</p>
  }
  const run = async () => {
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setState({ s: 'loading' })
    const out = await fetchForecast(where.lat, where.lon, doc.date, ctl.signal)
    if (ctl.signal.aborted) return
    if (!out.ok) return setState({ s: 'error', reason: out.reason })
    const { hi, lo, sym, fetchedAt } = out.forecast
    ed.dispatch({ type: 'setDoc', patch: { weather: { src: 'met', hi, lo, ...(sym ? { sym } : {}), fetchedAt } } })
    setState({ s: 'done' })
  }
  return (
    <div className="weather__fetch">
      <button type="button" className="ed-btn" onClick={() => void run()} disabled={state.s === 'loading'}>
        Fetch forecast
      </button>
      <div role="status" className="weather__hint">
        {state.s === 'loading' ? <p>Fetching the forecast</p> : null}
        {state.s === 'done' ? <p>Forecast filled in from MET Norway. Editing a figure marks it as entered by hand.</p> : null}
        {state.s === 'error' ? <p className="weather__error">{FETCH_MESSAGES[state.reason]}</p> : null}
      </div>
    </div>
  )
}

/** Sunrise and sunset at the first mapped location, in the sheet's 12 or 24 hour setting. */
export function SunTimes({ doc, hour12 }: Pick<SectionProps, 'doc' | 'hour12'>) {
  const where = position(doc)
  const sun = where ? sunTimes(doc.date, where.lat, where.lon) : null
  if (!sun) return null
  const at = (m: number) => formatCall({ k: 't', m }, { hour12 })
  return (
    <p className="sun">
      <span>
        <span className="weather__word">Sunrise</span> <span className="time">{at(sun.sunrise)}</span>
      </span>
      <span>
        <span className="weather__word">Sunset</span> <span className="time">{at(sun.sunset)}</span>
      </span>
    </p>
  )
}

function WeatherEditor({ weather, doc }: { weather: WeatherValue | undefined; doc: Pick<Doc, 'date' | 'locations'> }) {
  const ed = useEditor()
  const selectId = useId()
  if (!ed) return null
  const { dispatch } = ed
  if (!weather) {
    return (
      <div className="weather weather--edit no-print">
        <AddRow label="Add weather" onClick={() => dispatch({ type: 'setDoc', patch: { weather: { src: 'manual' } } })} />
        <ForecastFetch doc={doc} />
      </div>
    )
  }
  // Any edit makes the figures hand-entered, so the MET Norway attribution is dropped.
  const change = (patch: Partial<WeatherValue>) => {
    const next = { ...weather, ...patch, src: 'manual' as const }
    delete next.fetchedAt
    const clean = Object.fromEntries(Object.entries(next).filter(([, v]) => v !== undefined)) as WeatherValue
    dispatch({ type: 'setDoc', patch: { weather: clean } })
  }
  return (
    <div className="weather weather--edit no-print">
      <div className="weather__fields">
        <span className="weather__word" aria-hidden="true">
          High
        </span>
        <DecimalField label="High (degrees C)" value={weather.hi} min={-60} max={60} onChange={(hi) => change({ hi })} />
        <span className="weather__word" aria-hidden="true">
          Low
        </span>
        <DecimalField label="Low (degrees C)" value={weather.lo} min={-60} max={60} onChange={(lo) => change({ lo })} />
        <span className="weather__word">C</span>
      </div>
      <div className="ed-select">
        <label htmlFor={selectId} className="weather__word">
          Symbol
        </label>
        <select
          id={selectId}
          className="ed-select__control"
          value={weather.sym && weather.sym in LABELS ? weather.sym : ''}
          onChange={(e) => change({ sym: e.target.value === '' ? undefined : e.target.value })}
        >
          <option value="">None</option>
          {Object.entries(LABELS).map(([key, text]) => (
            <option key={key} value={key}>
              {text}
            </option>
          ))}
        </select>
      </div>
      <p className="weather__source">{SOURCES[weather.src]}</p>
      <ForecastFetch doc={doc} />
      <button type="button" className="ed-btn" onClick={() => dispatch({ type: 'setDoc', patch: { weather: undefined } })}>
        Remove weather
      </button>
    </div>
  )
}

export function Weather({ doc }: Pick<SectionProps, 'doc'>) {
  const ed = useEditor()
  if (ed) return <WeatherEditor weather={doc.weather} doc={doc} />
  const w = doc.weather
  if (!w) return null
  const label = w.sym ? LABELS[w.sym] : undefined
  return (
    <div className="weather">
      <div className="weather__main">
        {w.sym && <Symbol sym={w.sym} />}
        <div>
          {label && <p className="weather__label">{label}</p>}
          <p className="weather__temps">
            {w.hi !== undefined && (
              <span>
                <span className="weather__word">High</span> {w.hi}°
              </span>
            )}
            {w.hi !== undefined && w.lo !== undefined && ' / '}
            {w.lo !== undefined && (
              <span>
                <span className="weather__word">Low</span> {w.lo}°
              </span>
            )}{' '}
            <span>C</span>
          </p>
        </div>
      </div>
      <p className="weather__source">{SOURCES[w.src]}</p>
    </div>
  )
}
