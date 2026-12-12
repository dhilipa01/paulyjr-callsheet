import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PrintButton } from './PrintButton'

describe('PrintButton', () => {
  const html = renderToStaticMarkup(<PrintButton />)

  it('shows a visible label', () => {
    expect(html).toContain('Print or save as PDF')
  })

  it('is a real button hidden from print', () => {
    expect(html).toContain('<button type="button" class="action no-print"')
  })

  it('explains the print dialog', () => {
    expect(html).toContain('Save as PDF')
    expect(html).toContain('Headers and footers')
  })
})
