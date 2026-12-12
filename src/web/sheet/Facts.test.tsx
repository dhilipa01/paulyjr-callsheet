import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Doc } from '../../core/schema'
import { EditorProvider } from '../editor'
import { Location } from './Location'
import { Weather } from './Weather'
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
})
