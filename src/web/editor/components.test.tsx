import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AddRow, EditorBar, EditSheet, HiddenNotice, NumberField, RowTools, SectionBar, TextField, TimeField } from './index'
import { EditorProvider, useEditableSheet, useEditor } from './useEditableSheet'
import { TimePicker } from './TimeField'
import { ConfirmReset } from './EditorBar'
import { makeSheet } from './fixture'
import { saveDraft } from './persistence'

const noop = () => {}

describe('TextField', () => {
  it('has a visually hidden label tied to the input', () => {
    const html = renderToStaticMarkup(<TextField value="Hi" onChange={noop} label="Title" required maxLength={10} />)
    expect(html).toMatch(/<label for="([^"]+)" class="sr-only">Title<\/label>/)
    const id = /for="([^"]+)"/.exec(html)![1]
    expect(html).toContain(`id="${id}"`)
    expect(html).toContain('maxLength="10"')
    expect(html).toContain('required')
  })
  it('renders a textarea when multiline', () => {
    expect(renderToStaticMarkup(<TextField value="a" onChange={noop} label="Note" multiline />)).toContain('<textarea')
  })
})

describe('NumberField', () => {
  it('is numeric and labelled', () => {
    const html = renderToStaticMarkup(<NumberField value={3} onChange={noop} label="Quantity" />)
    expect(html).toContain('inputMode="numeric"')
    expect(html).toContain('value="3"')
    expect(html).toContain('>Quantity</label>')
  })
})

describe('TimeField', () => {
  it('shows the time and a down chevron while closed, with the label for screen readers', () => {
    const html = renderToStaticMarkup(<TimeField value={{ k: 't', m: 510 }} onChange={noop} hour12 label="Crew call" />)
    expect(html).toContain('aria-expanded="false"')
    expect(html).toContain('aria-haspopup="dialog"')
    expect(html).toContain('8:30 AM')
    expect(html).toContain('Crew call: ')
    expect(html).toContain('ed-icon--chevron')
    expect(html).not.toContain('ed-icon--up')
    expect(html).not.toContain('<dialog')
  })
  it('names on call and no call in words', () => {
    expect(renderToStaticMarkup(<TimeField value={{ k: 'oc' }} onChange={noop} hour12 label="Call" />)).toContain('On call')
    expect(renderToStaticMarkup(<TimeField value={{ k: '-' }} onChange={noop} hour12 label="Call" />)).toContain('No call')
  })
})

describe('TimePicker', () => {
  const render = (props: Partial<Parameters<typeof TimePicker>[0]> = {}) =>
    renderToStaticMarkup(
      <TimePicker value={{ k: 't', m: 510 }} onChange={noop} hour12 label="Crew call" allowNone allowOnCall onClose={noop} {...props} />,
    )
  it('is a dialog titled by the label with named 44 px spinner buttons', () => {
    const html = render()
    expect(html).toMatch(/<dialog[^>]*aria-labelledby="([^"]+)"/)
    expect(html).toContain('>Crew call</h2>')
    for (const name of ['Increase hour', 'Decrease hour', 'Increase minute', 'Decrease minute']) {
      expect(html).toContain(`aria-label="${name}"`)
    }
    expect(html).toContain('>Done</button>')
    expect(html).toContain('Next day')
    expect(html).toContain('>AM</button>')
  })
  it('shows the clock face of the value', () => {
    const html = render({ value: { k: 't', m: 785 } })
    expect(html).toContain('value="1"')
    expect(html).toContain('value="05"')
    expect(html).toContain('>PM</button>')
  })
  it('has no AM or PM toggle in 24-hour mode', () => {
    const html = render({ hour12: false, value: { k: 't', m: 785 } })
    expect(html).not.toContain('>PM</button>')
    expect(html).toContain('value="13"')
  })
  it('offers No call and On call, honours allow flags and exposes the current kind', () => {
    const html = render({ value: { k: 'oc' } })
    expect(html).toContain('>No call</button>')
    expect(html).toMatch(/aria-pressed="true"[^>]*>On call</)
    const limited = render({ allowNone: false, allowOnCall: false })
    expect(limited).not.toContain('No call')
    expect(limited).not.toContain('On call')
  })
})

describe('EditSheet', () => {
  it('renders nothing while closed', () => {
    expect(renderToStaticMarkup(<EditSheet open={false} onClose={noop} title="Scene 1">x</EditSheet>)).toBe('')
  })
  it('renders a titled dialog with a Done button while open', () => {
    const html = renderToStaticMarkup(<EditSheet open onClose={noop} title="Scene 1">body text</EditSheet>)
    expect(html).toContain('<dialog')
    expect(html).toContain('>Scene 1</h2>')
    expect(html).toContain('>Done</button>')
    expect(html).toContain('body text')
  })
})

describe('row controls', () => {
  it('AddRow is a labelled button', () => {
    const html = renderToStaticMarkup(<AddRow label="Add talent" onClick={noop} />)
    expect(html).toContain('type="button"')
    expect(html).toContain('Add talent')
    expect(html).toContain('aria-hidden="true"')
  })
  it('RowTools names every button and disables the ends', () => {
    const first = renderToStaticMarkup(<RowTools index={0} count={3} onMove={noop} onRemove={noop} label="Ana" />)
    expect(first).toContain('aria-label="Remove Ana"')
    expect(first).toMatch(/aria-label="Move Ana up" disabled/)
    expect(first).not.toMatch(/aria-label="Move Ana down" disabled/)
    const last = renderToStaticMarkup(<RowTools index={2} count={3} onMove={noop} onRemove={noop} label="Ana" />)
    expect(last).toMatch(/aria-label="Move Ana down" disabled/)
    const only = renderToStaticMarkup(<RowTools index={0} count={1} onMove={noop} onRemove={noop} label="Ana" />)
    expect(only.match(/disabled/g)).toHaveLength(2)
  })
  it('SectionBar shows the total and the toggle state', () => {
    const shown = renderToStaticMarkup(<SectionBar id="extras-h" title="Extras" count={3} hidden={false} onToggleHidden={noop} />)
    expect(shown).toContain('id="extras-h"')
    expect(shown).toContain('(3 total)')
    expect(shown).toContain('Hide on sheet')
    expect(shown).toContain('aria-pressed="false"')
    const hidden = renderToStaticMarkup(<SectionBar id="extras-h" title="Extras" hidden onToggleHidden={noop} />)
    expect(hidden).toContain('Show on sheet')
    expect(hidden).toContain('aria-pressed="true"')
    expect(hidden).not.toContain('total')
  })
  it('HiddenNotice says the section is hidden and offers to show it', () => {
    const html = renderToStaticMarkup(<HiddenNotice name="Extras grid" onShow={noop} />)
    expect(html).toContain('Extras grid will be hidden on this call sheet.')
    expect(html).toContain('Show on call sheet')
  })
})

describe('EditorBar', () => {
  it.each([
    ['saved', 'Saved'],
    ['saving', 'Saving...'],
    ['unsaved', 'Unsaved changes'],
    ['unavailable', 'Changes are not saved on this device'],
  ] as const)('says %s', (save, text) => {
    const html = renderToStaticMarkup(<EditorBar save={save} canUndo onUndo={noop} onReset={noop} />)
    expect(html).toContain(text)
    expect(html).toContain('role="status"')
    expect(html).toContain('Reset to sample')
  })
  it('disables Undo when there is nothing to undo', () => {
    expect(renderToStaticMarkup(<EditorBar save="saved" canUndo={false} onUndo={noop} onReset={noop} />)).toMatch(/disabled=""[^>]*>[^U]*Undo/)
  })
  it('confirms a reset in a dialog', () => {
    const html = renderToStaticMarkup(<ConfirmReset onClose={noop} onConfirm={noop} />)
    expect(html).toContain('<dialog')
    expect(html).toContain('Keep my edits')
    expect(html).toContain('aria-labelledby')
  })
})

describe('the editing hook and context', () => {
  it('useEditor is null without a provider', () => {
    let seen: unknown = 'unset'
    const Probe = () => {
      seen = useEditor()
      return null
    }
    renderToStaticMarkup(<Probe />)
    expect(seen).toBeNull()
  })
  it('RowTools adds a labelled drag handle only when asked, keeping the buttons', () => {
    const plain = renderToStaticMarkup(<RowTools index={1} count={3} label="Ann" onMove={noop} onRemove={noop} />)
    expect(plain).not.toContain('Drag to reorder')
    const html = renderToStaticMarkup(<RowTools index={1} count={3} label="Ann" onMove={noop} onRemove={noop} onDragMove={noop} />)
    expect(html).toContain('aria-label="Drag to reorder Ann"')
    expect(html).toContain('ed-drag')
    expect(html).toContain('aria-label="Move Ann up"')
    expect(html).toContain('aria-label="Move Ann down"')
  })
  it('the provider supplies editing state', () => {
    let seen: ReturnType<typeof useEditor> = null
    const Probe = () => {
      seen = useEditor()
      return null
    }
    renderToStaticMarkup(
      <EditorProvider initial={makeSheet()} hour12={false} editing>
        <Probe />
      </EditorProvider>,
    )
    expect(seen).toMatchObject({ editing: true, hour12: false, canUndo: false, save: 'saved' })
    expect(typeof seen!.dispatch).toBe('function')
  })
  it('starts from a saved draft, else from the initial sheet', () => {
    const data: Record<string, string> = {}
    const storage = {
      getItem: (k: string) => data[k] ?? null,
      setItem: (k: string, v: string) => {
        data[k] = v
      },
      removeItem: (k: string) => {
        delete data[k]
      },
    } as unknown as Storage
    const base = makeSheet()
    const read = () => {
      let title = ''
      const Probe = () => {
        title = useEditableSheet(base, storage).sheet.doc.title
        return null
      }
      renderToStaticMarkup(<Probe />)
      return title
    }
    expect(read()).toBe(base.doc.title)
    saveDraft({ ...base, doc: { ...base.doc, title: 'Drafted' } }, storage)
    expect(read()).toBe('Drafted')
  })
})
