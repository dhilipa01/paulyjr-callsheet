import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Doc } from '../../core/schema'
import { EditorProvider } from '../editor'
import { Location } from './Location'
import { PlaceSearchPanel } from './PlaceSearch'
import { SunTimes, Weather } from './Weather'
import { sampleSheet } from './sample'

const doc = sampleSheet.doc

describe('Location', () => {
  const html = renderToStaticMarkup(<Location doc={doc} hour12 />)
  const SAFARI =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
  it('shows the name and one directions action, Google Maps by default', () => {
    expect(html).toContain('Christ The King Monastery Parish Church')
    expect(html.match(/class="action"/g)).toHaveLength(1)
    expect(html).toContain('Get directions')
    expect(html).toContain('href="https://www.google.com/maps/dir/')
    expect(html).toContain('Opens Google Maps')
    expect(html).not.toContain('maps.apple.com')
    expect(html).not.toContain('OpenStreetMap')
    expect(html).toContain('rel="noopener noreferrer"')
  })
  it('opens Apple Maps for a Safari browser', () => {
    const out = renderToStaticMarkup(<Location doc={doc} hour12 userAgent={SAFARI} />)
    expect(out.match(/class="action"/g)).toHaveLength(1)
    expect(out).toContain('href="https://maps.apple.com/')
    expect(out).toContain('Opens Apple Maps')
    expect(out).not.toContain('google.com')
    expect(out).not.toContain('OpenStreetMap')
  })
  it('shows no actions without coordinates', () => {
    const [first] = doc.locations
    if (!first) throw new Error('sample has no location')
    const bare = { ...first, lat: undefined, lon: undefined }
    const out = renderToStaticMarkup(<Location doc={{ ...doc, locations: [bare] }} hour12 />)
    expect(out).toContain(first.name)
    expect(out).not.toContain('directions')
    expect(out).not.toContain('OpenStreetMap')
  })
  it('is empty without locations', () => {
    expect(renderToStaticMarkup(<Location doc={{ ...doc, locations: [] }} hour12 />)).toBe('')
  })
})

describe('Weather', () => {
  it('shows temperatures, words and source', () => {
    const html = renderToStaticMarkup(<Weather doc={doc} />)
    expect(html).toContain('33')
    expect(html).toContain('24')
    expect(html).toContain('High')
    expect(html).toContain('Low')
    expect(html).toContain('Partly cloudy')
    expect(html).toContain('Entered by hand')
    expect(html).toContain('aria-hidden="true"')
  })
  it('shows the MET Norway attribution', () => {
    const weather = { ...(doc.weather as NonNullable<Doc['weather']>), src: 'met' as const }
    expect(renderToStaticMarkup(<Weather doc={{ ...doc, weather }} />)).toContain(
      'Based on data from MET Norway',
    )
  })
  it('shows nothing for an unknown symbol', () => {
    const weather = { src: 'manual' as const, hi: 30, sym: 'tornado' }
    const html = renderToStaticMarkup(<Weather doc={{ ...doc, weather }} />)
    expect(html).not.toContain('<svg')
    expect(html).not.toContain('tornado')
  })
  it('is empty without weather', () => {
    expect(renderToStaticMarkup(<Weather doc={{ ...doc, weather: undefined }} />)).toBe('')
  })
})

describe('editing', () => {
  const edit = (node: React.ReactNode) =>
    renderToStaticMarkup(
      <EditorProvider initial={sampleSheet} hour12 editing>
        {node}
      </EditorProvider>,
    )

  it('edits the location fields, map position and the add link', () => {
    const html = edit(<Location doc={doc} hour12 />)
    expect(html).toContain('>Name</label>')
    expect(html).toContain('>Address</label>')
    expect(html).toContain('>Parking</label>')
    expect(html).toContain('Map position (latitude, longitude)')
    expect(html).toContain('>Latitude</label>')
    expect(html).toContain('Used for the Get directions button.')
    expect(html).toContain('Add location')
    expect(html).toContain('no-print')
    expect(html).not.toContain('Get directions</a>')
  })
  it('edits weather with real labels and a remove control', () => {
    const html = edit(<Weather doc={doc} />)
    expect(html).toContain('>High (degrees C)</label>')
    expect(html).toContain('>Low (degrees C)</label>')
    expect(html).toContain('>Symbol</label>')
    expect(html).toContain('<option value="rain">Rain</option>')
    expect(html).toContain('Remove weather')
  })
  it('offers to add weather when there is none', () => {
    const html = edit(<Weather doc={{ ...doc, weather: undefined }} />)
    expect(html).toContain('Add weather')
    expect(html).not.toContain('Remove weather')
  })

  it('offers Search place in the location editor, closed until pressed', () => {
    const html = edit(<Location doc={doc} hour12 />)
    expect(html).toContain('Search place')
    expect(html).toContain('aria-expanded="false"')
    expect(html).not.toContain('Search for a place')
  })
  it('offers Fetch forecast only for a mapped location and a date in the window', () => {
    const today = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)
    expect(edit(<Weather doc={{ ...doc, date: today }} />)).toContain('Fetch forecast')
    expect(edit(<Weather doc={doc} />)).not.toContain('Fetch forecast')
    expect(edit(<Weather doc={doc} />)).toContain('Forecasts cover today and the next nine days')
    const bare = { ...doc, date: today, locations: doc.locations.map((l) => ({ ...l, lat: undefined, lon: undefined })) }
    const html = edit(<Weather doc={bare} />)
    expect(html).not.toContain('Fetch forecast')
    expect(html).toContain('give a location a map position first')
  })
})

describe('SunTimes', () => {
  it('shows sunrise and sunset in the sheet clock setting', () => {
    const h12 = renderToStaticMarkup(<SunTimes doc={doc} hour12 />)
    expect(h12).toMatch(/Sunrise.*6:3\d AM/)
    expect(h12).toMatch(/Sunset.*6:3\d PM/)
    const h24 = renderToStaticMarkup(<SunTimes doc={doc} hour12={false} />)
    expect(h24).toMatch(/06:3\d/)
    expect(h24).toMatch(/18:3\d/)
  })
  it('is empty without a mapped location', () => {
    const bare = { ...doc, locations: doc.locations.map((l) => ({ ...l, lat: undefined, lon: undefined })) }
    expect(renderToStaticMarkup(<SunTimes doc={bare} hour12 />)).toBe('')
  })
})

describe('PlaceSearchPanel', () => {
  const render = (state: Parameters<typeof PlaceSearchPanel>[0]['state']) =>
    renderToStaticMarkup(
      <PlaceSearchPanel id="p" query="kochi" state={state} onQuery={() => undefined} onSearch={() => undefined} onPick={() => undefined} />,
    )
  it('labels the search box and has a Search button', () => {
    const html = render({ s: 'idle' })
    expect(html).toContain('>Search for a place</label>')
    expect(html).toContain('>Search</button>')
  })
  it('lists results as radios with the attribution', () => {
    const html = render({
      s: 'results',
      hits: [{ name: 'Fort Kochi', address: 'Fort Kochi, Kerala, India', lat: 9.9639, lon: 76.2427 }],
      attribution: '© OpenStreetMap contributors',
    })
    expect(html).toContain('type="radio"')
    expect(html).toContain('Fort Kochi, Kerala, India')
    expect(html).toContain('© OpenStreetMap contributors')
    expect(html).not.toContain('chevron')
  })
  it('words the loading, empty and error states', () => {
    expect(render({ s: 'loading' })).toContain('Searching')
    expect(render({ s: 'empty' })).toContain('No places found')
    expect(render({ s: 'error', reason: 'unavailable' })).toContain('the sheet still saves')
  })
})
