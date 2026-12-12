import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { Doc } from '../../core/schema'
import { makeSheet } from '../editor/fixture'
import { EditorProvider } from '../editor'
import { Attachments, FileSourceProvider } from './Attachments'

const files: NonNullable<Doc['attachments']> = [
  { id: 'f-map', name: 'map.pdf', type: 'application/pdf', size: 2048 },
  { id: 'f-pic', name: 'set.png', type: 'image/png', size: 1536 * 1024, priv: true },
]
const docWith = (attachments?: Doc['attachments']): Doc => ({ ...makeSheet().doc, ...(attachments ? { attachments } : {}) })
const source = { load: () => Promise.resolve(new Blob()) }

describe('Attachments (reading)', () => {
  it('renders nothing without files', () => {
    expect(renderToStaticMarkup(<Attachments doc={docWith()} />)).toBe('')
  })

  it('lists name, type and size with a download button, and Open for images only', () => {
    const html = renderToStaticMarkup(
      <FileSourceProvider source={source}>
        <Attachments doc={docWith(files)} />
      </FileSourceProvider>,
    )
    expect(html).toContain('Attachments')
    expect(html).toContain('map.pdf')
    expect(html).toContain('PDF, 2 KB')
    expect(html).toContain('PNG, 1.5 MB, private links only')
    expect(html).toContain('aria-label="Download map.pdf, 2 KB"')
    expect(html).toContain('aria-label="Open set.png"')
    expect(html).not.toContain('aria-label="Open map.pdf"')
    expect(html).toContain('no-print')
    expect(html).not.toContain('type="file"')
  })
})

describe('Attachments (editing)', () => {
  it('is disabled with one line until the sheet is published', () => {
    const html = renderToStaticMarkup(
      <EditorProvider initial={makeSheet()} hour12 editing>
        <Attachments doc={makeSheet().doc} />
      </EditorProvider>,
    )
    expect(html).toContain('Publish the sheet first, then you can attach files.')
    expect(html).not.toContain('type="file"')
  })
})

describe('Attachments (editing, published)', () => {
  it('offers the file input, a private switch and remove for each file', () => {
    const store: Record<string, string> = {
      'paulyjr.published.v1': JSON.stringify({ id: 'abc', editToken: 'A'.repeat(22), rev: 1 }),
    }
    vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: () => undefined, removeItem: () => undefined })
    try {
      const sheet = makeSheet()
      sheet.doc.attachments = files
      const html = renderToStaticMarkup(
        <EditorProvider initial={sheet} hour12 editing>
          <Attachments doc={sheet.doc} />
        </EditorProvider>,
      )
      expect(html).toContain('type="file"')
      expect(html).toContain('accept="application/pdf,image/png,image/jpeg"')
      expect(html).toContain('Add file')
      expect(html).toContain('aria-label="Remove map.pdf"')
      expect(html).toContain('Private')
      expect(html).not.toContain('Publish the sheet first')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
