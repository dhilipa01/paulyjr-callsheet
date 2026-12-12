import { useEffect, useId, useRef, useState } from 'react'
import type { JSX } from 'react'
import { searchPlaces } from '../places/api'
import type { PlaceHit } from '../places/api'
import { Chevron } from './ContactActions'
import './PlaceSearch.css'

export type SearchState =
  | { s: 'idle' }
  | { s: 'loading' }
  | { s: 'error'; reason: 'unavailable' | 'busy' | 'invalid' }
  | { s: 'empty' }
  | { s: 'results'; hits: PlaceHit[]; attribution: string }

const ERRORS: Record<'unavailable' | 'busy' | 'invalid', string> = {
  unavailable: 'Place search is not available right now. Type the address and map position by hand instead; the sheet still saves.',
  busy: 'Too many searches. Wait a little, then search again.',
  invalid: 'Type at least two characters to search.',
}

type PanelProps = {
  id: string
  query: string
  state: SearchState
  onQuery: (q: string) => void
  onSearch: () => void
  onPick: (hit: PlaceHit) => void
}

/** The search box and its labelled states. Pure, so it can be rendered in any state for tests. */
export function PlaceSearchPanel({ id, query, state, onQuery, onSearch, onPick }: PanelProps): JSX.Element {
  const inputId = `${id}-q`
  return (
    <div className="place-search__panel" id={id}>
      <div className="place-search__bar">
        <label htmlFor={inputId} className="ed-field__label">
          Search for a place
        </label>
        <div className="place-search__row-input">
          <input
            id={inputId}
            className="place-search__input"
            type="search"
            value={query}
            maxLength={120}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                onSearch()
              }
            }}
          />
          <button type="button" className="ed-btn" onClick={onSearch} disabled={state.s === 'loading'}>
            Search
          </button>
        </div>
      </div>
      <div role="status" className="place-search__status">
        {state.s === 'loading' ? <p>Searching</p> : null}
        {state.s === 'empty' ? <p>No places found. Try a different name, or type the address by hand.</p> : null}
        {state.s === 'error' ? <p className="place-search__error">{ERRORS[state.reason]}</p> : null}
      </div>
      {state.s === 'results' ? (
        <fieldset className="place-search__results">
          <legend>Results, pick one to fill the location</legend>
          <ul>
            {state.hits.map((hit, i) => (
              <li key={`${hit.lat},${hit.lon},${i}`}>
                <label className="place-search__option">
                  <input type="radio" name={`${id}-pick`} onChange={() => onPick(hit)} />
                  <span className="place-search__text">
                    <span className="place-search__name">{hit.name}</span>
                    <span className="place-search__address">{hit.address}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          <p className="place-search__credit">{state.attribution}</p>
        </fieldset>
      ) : null}
    </div>
  )
}

type Props = { initialQuery: string; onPick: (hit: PlaceHit) => void }

export function PlaceSearch({ initialQuery, onPick }: Props): JSX.Element {
  const id = useId()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState(initialQuery)
  const [state, setState] = useState<SearchState>({ s: 'idle' })
  const [filled, setFilled] = useState<string | null>(null)
  const abort = useRef<AbortController | null>(null)
  useEffect(() => () => abort.current?.abort(), [])

  const search = async () => {
    const q = query.trim()
    if (q.length < 2) return setState({ s: 'error', reason: 'invalid' })
    abort.current?.abort()
    const ctl = new AbortController()
    abort.current = ctl
    setState({ s: 'loading' })
    const out = await searchPlaces(q, ctl.signal)
    if (ctl.signal.aborted) return
    if (!out.ok) return setState({ s: 'error', reason: out.reason })
    setState(out.results.length === 0 ? { s: 'empty' } : { s: 'results', hits: out.results, attribution: out.attribution })
  }

  return (
    <div className="place-search no-print">
      <button
        type="button"
        className="ed-btn"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => {
          setOpen((v) => !v)
          setFilled(null)
        }}
      >
        Search place
        <Chevron />
      </button>
      {filled ? (
        <p role="status" className="place-search__filled">
          Filled from {filled}. Check the details below.
        </p>
      ) : null}
      {open ? (
        <PlaceSearchPanel
          id={id}
          query={query}
          state={state}
          onQuery={setQuery}
          onSearch={() => void search()}
          onPick={(hit) => {
            onPick(hit)
            setFilled(hit.name)
            setOpen(false)
            setState({ s: 'idle' })
          }}
        />
      ) : null}
    </div>
  )
}
