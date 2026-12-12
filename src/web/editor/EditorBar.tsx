import './Editor.css'
import { useId, useState } from 'react'
import type { SaveState } from './useEditableSheet'
import { UndoIcon } from './icons'
import { useModal } from './useModal'

const saveText: Record<SaveState, string> = {
  saved: 'Saved',
  saving: 'Saving...',
  unsaved: 'Unsaved changes',
  unavailable: 'Changes are not saved on this device',
}

type EditorBarProps = { save: SaveState; canUndo: boolean; onUndo: () => void; onReset: () => void }

export function EditorBar({ save, canUndo, onUndo, onReset }: EditorBarProps) {
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="ed-bar">
      <p className={save === 'unavailable' ? 'ed-bar__status ed-bar__status--warn' : 'ed-bar__status'} role="status">
        {saveText[save]}
      </p>
      <button type="button" className="ed-btn" disabled={!canUndo} onClick={onUndo}>
        <UndoIcon />
        Undo
      </button>
      <button type="button" className="ed-btn" onClick={() => setConfirming(true)}>
        Reset to sample
      </button>
      {confirming ? (
        <ConfirmReset
          onClose={() => setConfirming(false)}
          onConfirm={() => {
            setConfirming(false)
            onReset()
          }}
        />
      ) : null}
    </div>
  )
}

export function ConfirmReset({ onClose, onConfirm }: { onClose: () => void; onConfirm: () => void }) {
  const titleId = useId()
  const modal = useModal(onClose)
  return (
    <dialog {...modal} className="ed-dialog ed-confirm" aria-labelledby={titleId}>
      <div className="ed-dialog__body">
        <h2 id={titleId} className="ed-dialog__title">
          Reset to the sample sheet?
        </h2>
        <p>Your edits on this device are discarded and the sample sheet comes back. This cannot be undone.</p>
        <div className="ed-dialog__actions">
          <button type="button" className="ed-btn" onClick={() => modal.ref.current?.close()}>
            Keep my edits
          </button>
          <button type="button" className="ed-btn ed-btn--primary" onClick={onConfirm}>
            Reset to sample
          </button>
        </div>
      </div>
    </dialog>
  )
}
