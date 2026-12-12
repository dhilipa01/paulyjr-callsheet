import type { Sheet } from '../../core/schema'
import { EditorBar, useDraftSheet } from '../editor'
import { ShareButton } from '../share/ShareButton'
import './SheetBar.css'

type Props = {
  sheet: Sheet
  editing: boolean
  canEdit: boolean
  onToggleEditing: () => void
  // Called first when printing while editing; it must switch editing off.
  onBeforePrint: () => void
}

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

export function SheetBar({ sheet, editing, canEdit, onToggleEditing, onBeforePrint }: Props) {
  const draft = useDraftSheet()

  // The edit view must never reach the printer, so leave it and let the page redraw first.
  const print = async () => {
    if (editing) {
      onBeforePrint()
      await nextFrame()
      await nextFrame()
    }
    window.print()
  }

  return (
    <div className="sheet-bar no-print">
      <div className="sheet-bar__row">
        <p className="sheet-bar__name">Call sheet</p>
        <div className="sheet-bar__actions">
          {canEdit ? (
            <button type="button" className="action" aria-pressed={editing} onClick={onToggleEditing}>
              {editing ? 'Done editing' : 'Edit sheet'}
            </button>
          ) : null}
          <button type="button" className="action" onClick={print}>
            Print or save as PDF
          </button>
          <ShareButton sheet={sheet} />
        </div>
      </div>
      {editing && draft ? (
        <EditorBar save={draft.save} canUndo={draft.canUndo} onUndo={draft.undo} onReset={draft.reset} />
      ) : null}
      <p className="muted sheet-bar__hint">In the print dialog choose Save as PDF and untick Headers and footers.</p>
    </div>
  )
}
