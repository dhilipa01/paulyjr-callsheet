import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Doc } from '../../core/schema'
import { DayTimeline } from './DayTimeline'
import { HeroBadge } from './HeroBadge'
import { Watermark } from './Watermark'
import { sampleSheet } from './sample'

const doc = sampleSheet.doc

function letters(html: string): string {
  return /<text[^>]*>([^<]*)<\/text>/.exec(html)?.[1] ?? ''
}

describe('HeroBadge', () => {
  it('uses the initials of the title', () => {
    expect(letters(renderToStaticMarkup(<HeroBadge title={doc.title} />))).toBe('BKU')
  })
  it('caps the monogram at three uppercase letters and skips empty words', () => {
    expect(letters(renderToStaticMarkup(<HeroBadge title="  one  two three four " />))).toBe('OTT')
  })
  it('shows nothing inside for an empty title', () => {
    expect(renderToStaticMarkup(<HeroBadge title="  " />)).not.toContain('<text')
  })
  it('is decorative', () => {
    const html = renderToStaticMarkup(<HeroBadge title="A" />)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toContain('focusable="false"')
  })
})

describe('DayTimeline', () => {
  const withTimes = (keyTimes: Doc['keyTimes']): Doc => ({ ...doc, keyTimes })

  it('is empty with fewer than two real times', () => {
    const one = doc.keyTimes.slice(0, 1)
    const odd: Doc['keyTimes'] = [
      ...one,
      { id: 'x1', label: 'Later', call: { k: 'oc' } },
      { id: 'x2', label: 'None', call: { k: '-' } },
    ]
    expect(renderToStaticMarkup(<DayTimeline doc={withTimes(odd)} hour12 />)).toBe('')
  })
  it('lists every time in order for screen readers, with the visual part hidden', () => {
    const html = renderToStaticMarkup(<DayTimeline doc={doc} hour12 />)
    const list = /<ol class="sr-only">(.*)<\/ol>/.exec(html)?.[1] ?? ''
    const items = [...list.matchAll(/<li>(.*?)<\/li>/g)].map((m) => m[1])
    expect(items).toEqual([
      'Crew call: 7:30 AM',
      'Breakfast: 7:45 AM',
      'Talent call: 8:30 AM',
      'First shot: 9:00 AM',
      'Lunch: 1:00 PM',
      'Est. wrap: 5:30 PM',
    ])
    expect(html).toContain('class="daytl" style="--above:')
    expect(html).toMatch(/class="daytl"[^>]*aria-hidden="true"/)
  })
  it('sorts times that arrive out of order', () => {
    const reversed = withTimes([...doc.keyTimes].reverse())
    const html = renderToStaticMarkup(<DayTimeline doc={reversed} hour12 />)
    expect(html.indexOf('Crew call: ')).toBeLessThan(html.indexOf('Est. wrap: '))
  })
  it('respects hour12', () => {
    const html = renderToStaticMarkup(<DayTimeline doc={doc} hour12={false} />)
    expect(html).toContain('Lunch: 13:00')
    expect(html).not.toContain('PM')
  })
  it('emphasises the first shot only', () => {
    const html = renderToStaticMarkup(<DayTimeline doc={doc} hour12 />)
    expect(html.match(/daytl__tick--key/g)).toHaveLength(1)
  })
  it('never lets two labels in a lane share space', () => {
    const html = renderToStaticMarkup(<DayTimeline doc={doc} hour12 />)
    expect(html.match(/daytl__tick--above/g)?.length).toBeGreaterThan(0)
    expect(html.match(/daytl__tick--below/g)?.length).toBeGreaterThan(0)
  })
})

describe('Watermark', () => {
  it('renders the brand and both layers hidden from assistive technology', () => {
    const html = renderToStaticMarkup(<Watermark brand="PaulyJr" draft />)
    expect(html).toContain('PaulyJr')
    expect(html.match(/aria-hidden="true"/g)).toHaveLength(2)
  })
  it('escapes hostile brand text', () => {
    const html = renderToStaticMarkup(<Watermark brand={'A&B <script>x</script>'} draft={false} />)
    expect(html).not.toContain('<script')
    expect(html).toContain('&amp;')
  })
  it('caps the brand at 24 characters', () => {
    const html = renderToStaticMarkup(<Watermark brand={'x'.repeat(40)} draft={false} />)
    expect(html).toContain('x'.repeat(24))
    expect(html).not.toContain('x'.repeat(25))
  })
  it('draws DRAFT only for drafts', () => {
    expect(renderToStaticMarkup(<Watermark brand="B" draft />)).toContain('DRAFT')
    expect(renderToStaticMarkup(<Watermark brand="B" draft={false} />)).not.toContain('DRAFT')
  })
  it('uses a valid pattern id', () => {
    const html = renderToStaticMarkup(<Watermark brand="B" draft={false} />)
    expect(html).toMatch(/<pattern id="wm-[A-Za-z0-9_-]+"/)
  })
})
