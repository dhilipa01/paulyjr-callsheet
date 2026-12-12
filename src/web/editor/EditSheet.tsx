import './Editor.css'
import { useId, type ReactNode } from 'react'
import { useModal } from './useModal'

type EditSheetProps = { open: boolean; onClose: () => void; title: string; children: ReactNode }

// Edits one row. A bottom sheet on a phone and a centred modal on wide screens (see Editor.css).
export function EditSheet({ open, onClose, title, children }: EditSheetProps) {
  return open ? (
    <EditSheetDialog onClose={onClose} title={title}>
      {children}
    </EditSheetDialog>
  ) : null
}

function EditSheetDialog({ onClose, title, children }: Omit<EditSheetProps, 'open'>) {
  const titleId = useId()
  const modal = useModal(onClose)
  return (
    <dialog {...modal} className="ed-dialog ed-editsheet" aria-labelledby={titleId}>
      <div className="ed-dialog__body">
        <div className="ed-editsheet__head">
          <h2 id={titleId} className="ed-dialog__title">
            {title}
          </h2>
          <button type="button" className="ed-btn ed-btn--primary" onClick={() => modal.ref.current?.close()}>
            Done
          </button>
        </div>
        <div className="ed-editsheet__fields">{children}</div>
      </div>
    </dialog>
  )
}
