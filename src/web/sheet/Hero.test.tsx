import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EditorProvider } from '../editor'
import { Hero } from './Hero'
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

describe('Hero', () => {
  const crew = doc.crew.find((p) => p.hero === true)
  const contacts = { [crew?.id ?? 'none']: { phone: '+44 7700 900123' } }

  it('shows the general call, date, day count and key times in time order', () => {
    const h12 = renderToStaticMarkup(<Hero doc={doc} hour12 />)
    expect(h12).toContain('<header class="hero-block">')
    expect(h12).toContain('General call')
    expect(h12).toContain('Day ')
    expect(h12.indexOf('Crew call')).toBeLessThan(h12.indexOf('Est. wrap'))
    expect(h12).toContain('7:30 AM')
    expect(h12).toContain('5:30 PM')
    const h24 = renderToStaticMarkup(<Hero doc={doc} hour12={false} />)
    expect(h24).toContain('07:30')
    expect(h24).toContain('17:30')
  })
  it('links the phone of a key contact only when contacts are passed', () => {
    expect(renderToStaticMarkup(<Hero doc={doc} contacts={contacts} hour12 />)).toContain('href="tel:')
    expect(renderToStaticMarkup(<Hero doc={doc} hour12 />)).not.toContain('tel:')
  })
  it('has no editing chrome when read-only', () => {
    expect(renderToStaticMarkup(<Hero doc={doc} hour12 />)).not.toContain('no-print')
  })
  it('edits every hero field inline', () => {
    const html = renderToStaticMarkup(
      <EditorProvider initial={sampleSheet} hour12 editing>
        <Hero doc={doc} hour12 />
      </EditorProvider>,
    )
    expect(html).toContain('type="date"')
    expect(html).toContain(`value="${doc.date}"`)
    expect(html).toContain('>Production company, also the watermark</label>')
    expect(html).toContain('>Title</label>')
    expect(html).toContain('>Note for everyone</label>')
    expect(html).toContain('Add time')
    expect(html).toContain('Sheet settings')
  })
})
