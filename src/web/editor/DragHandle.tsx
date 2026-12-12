import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { boundaryY, dropDelta, slotAt } from './dragMath'
import { GripIcon } from './icons'
import type { EditAction, ListSection } from './state'

type Props = {
  label: string
  index: number
  count: number
  /** Called once on drop with the signed distance; never with zero. */
  onDrop: (delta: number) => void
  /** The arrow keys on the handle step one place, the same as the move buttons. */
  onStep: (delta: -1 | 1) => void
}

type Session = { rows: HTMLElement[]; row: HTMLElement; from: number; slot: number; line: HTMLElement }

/** The action a drop dispatches. */
export const dragMoveAction = (section: ListSection, id: string, delta: number): EditAction => ({
  type: 'moveRow',
  section,
  id,
  delta,
})

const rectsOf = (rows: HTMLElement[]) => rows.map((r) => r.getBoundingClientRect())

// Pointer events cover mouse, pen and touch. Only the handle has `touch-action: none`, so the page still scrolls
// everywhere else. The rows are the `.ed-row` siblings of the dragged row, which are the same list `moveRow` reorders.
export function DragHandle({ label, index, count, onDrop, onStep }: Props) {
  const session = useRef<Session | null>(null)
  const [active, setActive] = useState(false)

  const finish = (apply: boolean) => {
    const s = session.current
    session.current = null
    setActive(false)
    if (!s) return
    s.line.remove()
    s.row.classList.remove('ed-row--dragging')
    const delta = dropDelta(s.from, s.slot)
    if (apply && delta !== 0) onDrop(delta)
  }

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const row = e.currentTarget.closest<HTMLElement>('.ed-row')
    const list = row?.parentElement
    if (!row || !list) return
    const rows = [...list.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c.classList.contains('ed-row'))
    const from = rows.indexOf(row)
    if (from < 0 || rows.length < 2) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    const line = document.createElement('div')
    line.className = 'ed-dropline no-print'
    line.setAttribute('aria-hidden', 'true')
    document.body.append(line)
    row.classList.add('ed-row--dragging')
    session.current = { rows, row, from, slot: from, line }
    setActive(true)
    move(e.clientY)
  }

  const move = (y: number) => {
    const s = session.current
    if (!s) return
    const rects = rectsOf(s.rows)
    s.slot = slotAt(
      rects.map((r) => r.top + r.height / 2),
      y,
    )
    const top = boundaryY(
      rects.map((r) => r.top),
      rects.map((r) => r.bottom),
      s.slot,
    )
    const first = rects[0]
    const width = Math.max(...rects.map((r) => r.right)) - (first?.left ?? 0)
    s.line.style.insetInlineStart = `${first?.left ?? 0}px`
    s.line.style.inlineSize = `${width}px`
    s.line.style.transform = `translateY(${top}px)`
    // A drop beside the row's own place changes nothing, so the line says so by hiding.
    s.line.dataset.still = dropDelta(s.from, s.slot) === 0 ? 'true' : 'false'
  }

  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === 'ArrowUp' && index > 0) {
      e.preventDefault()
      onStep(-1)
    } else if (e.key === 'ArrowDown' && index < count - 1) {
      e.preventDefault()
      onStep(1)
    } else if (e.key === 'Escape') finish(false)
  }

  return (
    <button
      type="button"
      className={active ? 'ed-btn ed-btn--icon ed-drag ed-drag--active' : 'ed-btn ed-btn--icon ed-drag'}
      aria-label={`Drag to reorder ${label}`}
      aria-keyshortcuts="ArrowUp ArrowDown"
      onPointerDown={onPointerDown}
      onPointerMove={(e) => move(e.clientY)}
      onPointerUp={() => finish(true)}
      onPointerCancel={() => finish(false)}
      onLostPointerCapture={() => finish(false)}
      onKeyDown={onKeyDown}
    >
      <GripIcon />
    </button>
  )
}
