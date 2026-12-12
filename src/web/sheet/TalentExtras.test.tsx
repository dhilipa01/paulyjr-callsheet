import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { totalExtras } from '../../core/totals'
import { EditorProvider } from '../editor'
import { Extras } from './Extras'
import { sampleSheet } from './sample'
import { busySheet } from './sampleBusy'
import { Talent } from './Talent'

const { doc } = sampleSheet
const contacts = sampleSheet.private
const talent0 = doc.talent[0]?.name ?? ''

const edit = (node: React.ReactNode, initial = sampleSheet) =>
  renderToStaticMarkup(
    <EditorProvider initial={initial} hour12 editing>
      {node}
    </EditorProvider>,
  )

describe('talent contact columns', () => {
  it('shows Phone and Email columns with plain tel and mailto links when contacts exist', () => {
    const html = renderToStaticMarkup(<Talent doc={doc} contacts={contacts} hour12={false} />)
    expect(html).toContain('>Phone<')
    expect(html).toContain('>Email<')
    expect(html).toContain('href="tel:+919000000001"')
    expect(html).toContain('href="mailto:justin@mock.test"')
    expect(html).toContain('>Contact<')
  })

  it('shows none of it on a view link', () => {
    const html = renderToStaticMarkup(<Talent doc={doc} hour12={false} />)
    expect(html).not.toContain('>Phone<')
    expect(html).not.toContain('>Email<')
    expect(html).not.toContain('mailto:')
  })
})

describe('talent editing markup', () => {
  const html = edit(<Talent doc={doc} contacts={contacts} hour12 />)
  it('has the section bar, add button and status legend', () => {
    expect(html).toContain('ed-sectionbar')
    expect(html).toContain(`(${doc.talent.length} total)`)
    expect(html).toContain('Add talent')
    expect(html).toContain('W work, SW start work, SWF start work finish, WF work finish, H hold, R rehearse')
  })
  it('has required text fields, a status select and time fields', () => {
    expect(html).toContain(`Name of ${talent0}`)
    expect(html).toContain('required')
    expect(html).toContain('<select')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain(`Phone of ${talent0}`)
    expect(html).toContain('Row tools for')
  })
  it('gives phones an Edit button and keeps editing chrome out of print', () => {
    expect(html).toContain(`aria-label="Edit ${talent0}"`)
    expect(html).toContain('no-print')
  })
  it('shows the hidden notice when hidden', () => {
    const hidden = { ...sampleSheet, doc: { ...doc, hidden: ['talent' as const] } }
    expect(edit(<Talent doc={hidden.doc} hour12 />, hidden)).toContain('Talent will be hidden on this call sheet.')
    expect(html).not.toContain('will be hidden')
  })
})

describe('extras total', () => {
  it('sums the quantities in the heading and a total row', () => {
    const html = renderToStaticMarkup(<Extras doc={doc} hour12={false} />)
    const total = totalExtras(doc)
    expect(html).toContain(`Extras and atmosphere (${total} total)`)
    expect(html).toMatch(new RegExp(`people__row--total[^>]*>.*?<span class="num">${total}</span>`))
  })
  it("sums the busy sample", () => {
    const total = totalExtras(busySheet.doc)
    expect(renderToStaticMarkup(<Extras doc={busySheet.doc} hour12={false} />)).toContain(`(${total} total)`)
  })
})

describe('extras editing markup', () => {
  it('has quantity, character, times, Optional, tools, add button and a live total', () => {
    const html = edit(<Extras doc={doc} hour12 />)
    expect(html).toContain('inputMode="numeric"')
    expect(html).toContain('Add extra')
    expect(html).toContain('Optional')
    expect(html).toContain('Row tools for')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain(`(${totalExtras(doc)} total)`)
    expect(html).toContain('people__row--total')
  })
  it('shows the hidden notice when hidden', () => {
    const hidden = { ...sampleSheet, doc: { ...doc, hidden: ['extras' as const] } }
    expect(edit(<Extras doc={hidden.doc} hour12 />, hidden)).toContain('Show on call sheet')
  })
})
