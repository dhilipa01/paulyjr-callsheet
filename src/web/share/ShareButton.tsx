import { useState } from 'react'
import type { Sheet } from '../../core/schema'
import { ShareDialog } from './ShareDialog'

export function ShareButton({ sheet }: { sheet: Sheet }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="action no-print" onClick={() => setOpen(true)}>
        Share
      </button>
      {open ? <ShareDialog sheet={sheet} onClose={() => setOpen(false)} /> : null}
    </>
  )
}
