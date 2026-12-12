import type { JSX } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { Sheet } from '../../core/schema'
import { EditorProvider, useEditor } from '../editor'
import { Crew, CrewEditing } from './Crew'
import { Instructions } from './Instructions'
import { sampleSheet } from './sample'

const { doc } = sampleSheet
const contacts = sampleSheet.private

function hiding(...sections: Sheet['doc']['hidden']): Sheet {
  return { ...sampleSheet, doc: { ...doc, hidden: sections } }
}

function WideCrew() {
  const ed = useEditor()
  return ed ? <CrewEditing ed={ed} wide /> : null
}

function inEditor(node: JSX.Element, sheet: Sheet = sampleSheet): string {
  return renderToStaticMarkup(
    <EditorProvider initial={sheet} hour12={false} editing>
      {node}
    </EditorProvider>,
  )
}

describe('crew read view columns', () => {
  it('shows Phone and Email as plain linked text when contacts exist', () => {
    const html = renderToStaticMarkup(<Crew doc={doc} contacts={contacts} hour12={false} />)
    expect(html).toContain('>Phone</div>')
    expect(html).toContain('>Email</div>')
    expect(html).toMatch(/<a href="tel:\+919000000003">\+91 90000 00003<\/a>/)
    expect(html).toContain('<a href="mailto:producer1@mock.test">producer1@mock.test</a>')
  })

  it('has no Phone, Email or contact markup without contacts', () => {
    const html = renderToStaticMarkup(<Crew doc={doc} hour12={false} />)
    expect(html).not.toContain('Phone')
    expect(html).not.toContain('Email')
    expect(html).not.toContain('tel:')
    expect(html).not.toContain('mailto:')
    expect(html).toContain('>Position</div>')
    expect(html).toContain('>Call</div>')
  })
})

describe('crew editing markup', () => {
  const wide = inEditor(<WideCrew />)
  const phone = inEditor(<Crew doc={doc} hour12={false} />)

  it('shows the bar with a count and an editable department name', () => {
    expect(wide).toContain('Crew')
    expect(wide).toContain(`(${doc.crew.length} total)`)
    const depts = new Set(doc.crew.map((c) => c.dept))
    expect(wide.match(/>Department name, /g)).toHaveLength(depts.size)
    expect(wide).toContain('Remove department')
    expect(wide).toContain('>Add department<')
    expect(wide.match(/>Add crew</g)).toHaveLength(depts.size)
  })

  it('lays the person fields inline on a wide container', () => {
    expect(wide).toContain('Show in header')
    expect(wide).toContain('type="checkbox"')
    expect(wide).toContain('inputMode="tel"')
    expect(wide).toContain('inputMode="email"')
    expect(wide).toContain('value="producer1@mock.test"')
    expect(wide).toContain('aria-label="Row tools for ')
    expect(wide).toContain('>Position for ')
  })

  it('keeps a compact row with an Edit button on a phone', () => {
    expect(phone).toContain('>Edit</button>')
    expect(phone).toContain('aria-expanded=')
    expect(phone).not.toContain('Show in header')
    expect(phone).not.toContain('inputMode="tel"')
  })

  it('shows the hidden notice and dims the table', () => {
    const html = inEditor(<WideCrew />, hiding('crew'))
    expect(html).toContain('Crew will be hidden on this call sheet.')
    expect(html).toContain('crewed--hidden')
  })
})

describe('Instructions', () => {
  it('lists every department and its notes', () => {
    const html = renderToStaticMarkup(<Instructions doc={doc} hour12={false} />)
    expect(html).toContain('aria-labelledby="instructions-title"')
    expect(html).toContain('Special instructions')
    for (const item of doc.instructions) {
      expect(html).toContain(item.dept.replace('&', '&amp;'))
      expect(html).toContain(item.notes.slice(0, 20))
    }
  })

  it('renders nothing when there are none', () => {
    expect(renderToStaticMarkup(<Instructions doc={{ ...doc, instructions: [] }} hour12 />)).toBe('')
  })

  it('offers fields, a counter and an add link when editing', () => {
    const html = inEditor(<Instructions doc={doc} hour12={false} />)
    expect(html).toContain('>Add department notes<')
    expect(html).toContain('maxLength="500"')
    expect(html).toMatch(/\d+ characters left/)
    expect(html).toContain('<textarea')
    expect(html).toContain(`(${doc.instructions.length} total)`)
    expect(html).toContain('aria-label="Row tools for ')
  })

  it('shows the section in edit mode even when empty, and the hidden notice', () => {
    const empty: Sheet = { ...sampleSheet, doc: { ...doc, instructions: [], hidden: ['instructions'] } }
    const html = inEditor(<Instructions doc={empty.doc} hour12={false} />, empty)
    expect(html).toContain('>Add department notes<')
    expect(html).toContain('Special instructions will be hidden on this call sheet.')
  })
})
