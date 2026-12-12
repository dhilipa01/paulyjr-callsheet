import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { sampleSheet } from './sample'
import { SheetPage } from './SheetPage'

const render = (tier: 'view' | 'priv', sheet = sampleSheet) =>
  renderToStaticMarkup(<SheetPage sheet={sheet} options={{ tier, hour12: true }} />)

describe('the whole sheet page', () => {
  it('a view link puts no phone number, email or contact action anywhere on the page', () => {
    const html = render('view')
    for (const contact of Object.values(sampleSheet.private)) {
      if (contact.phone) expect(html).not.toContain(contact.phone)
      if (contact.email) expect(html).not.toContain(contact.email)
    }
    expect(html).not.toContain('tel:')
    expect(html).not.toContain('sms:')
    expect(html).not.toContain('mailto:')
    expect(html).not.toContain('Contact</button>')
  })

  it('a privileged link carries the contact actions', () => {
    const html = render('priv')
    expect(html).toContain('tel:+919000000003')
    expect(html).toContain('mailto:')
    expect(html).toContain('Contact')
  })

  it('shows the answer to the main question at the top', () => {
    const html = render('view')
    expect(html).toContain('General call')
    expect(html).toContain('8:00 AM')
    expect(html).toContain('Mon 16 Mar 2026')
    expect(html).toContain('Christ The King Monastery Parish Church')
    expect(html).toContain('Directions in Google Maps')
  })

  it('draws the brand watermark from the issuer, and DRAFT only for a draft', () => {
    expect(render('view')).toContain('PaulyJr')
    expect(render('view')).not.toContain('DRAFT')
    const draft = { ...sampleSheet, doc: { ...sampleSheet.doc, draft: true } }
    expect(render('view', draft)).toContain('DRAFT')
  })

  it('leaves a hidden section out of a view link', () => {
    const hidden = { ...sampleSheet, doc: { ...sampleSheet.doc, hidden: ['extras' as const] } }
    expect(render('view', hidden)).not.toContain('Church visitor')
    expect(render('view')).toContain('Church visitor')
  })
})
