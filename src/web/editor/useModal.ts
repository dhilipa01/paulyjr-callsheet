import { useEffect, useRef, type MouseEvent } from 'react'

// A native dialog opened with showModal() gives the focus trap, Escape and focus return for free.
// Callers mount the dialog only while it is open, so mounting is opening.
export function useModal(onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) dialog.showModal()
  }, [])
  return {
    ref,
    onClose,
    // The body fills the dialog, so a click that lands on the dialog itself is a click on the backdrop.
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      if (event.target === event.currentTarget) event.currentTarget.close()
    },
  }
}
