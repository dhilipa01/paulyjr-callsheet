import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Doc } from '../../core/schema'
import { KeyTimes } from './KeyTimes'
import { Location } from './Location'
import { Weather } from './Weather'
import { sampleSheet } from './sample'

const doc = sampleSheet.doc

describe('Location', () => {
  const html = renderToStaticMarkup(<Location doc={doc} hour12 />)
  it('shows the name, actions, links and attribution', () => {
    expect(html).toContain('Christ The King Monastery Parish Church')
    for (const label of ['Directions in Google Maps', 'Directions in Apple Maps', 'Open in OpenStreetMap']) {
      expect(html).toContain(label)
    }
    expect(html).toContain('href="https://www.google.com/maps/dir/')
    expect(html).toContain('href="https://maps.apple.com/')
    expect(html).toContain('href="https://www.openstreetmap.org/')
    expect(html.match(/rel="noopener noreferrer"/g)).toHaveLength(3)
    expect(html).toContain('Map data © OpenStreetMap contributors')
  })
  it('shows no actions without coordinates', () => {
    const [first] = doc.locations
    if (!first) throw new Error('sample has no location')
    const bare = { ...first, lat: undefined, lon: undefined }
    const out = renderToStaticMarkup(<Location doc={{ ...doc, locations: [bare] }} hour12 />)
    expect(out).toContain(first.name)
    expect(out).not.toContain('Directions')
    expect(out).not.toContain('OpenStreetMap')
  })
  it('is empty without locations', () => {
    expect(renderToStaticMarkup(<Location doc={{ ...doc, locations: [] }} hour12 />)).toBe('')
  })
})

describe('KeyTimes', () => {
  it('sorts by call and formats both clocks', () => {
    const h12 = renderToStaticMarkup(<KeyTimes doc={doc} hour12 />)
    expect(h12.indexOf('Crew call')).toBeLessThan(h12.indexOf('Est. wrap'))
    expect(h12).toContain('7:30 AM')
    expect(h12).toContain('5:30 PM')
    const h24 = renderToStaticMarkup(<KeyTimes doc={doc} hour12={false} />)
    expect(h24).toContain('07:30')
    expect(h24).toContain('17:30')
  })
  it('is empty without key times', () => {
    expect(renderToStaticMarkup(<KeyTimes doc={{ ...doc, keyTimes: [] }} hour12 />)).toBe('')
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
