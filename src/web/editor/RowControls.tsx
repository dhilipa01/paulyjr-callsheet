import './Editor.css'
import { DragHandle } from './DragHandle'
import { ArrowDownIcon, ArrowUpIcon, EyeIcon, EyeOffIcon, PlusIcon, TrashIcon } from './icons'

export function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className="ed-add" onClick={onClick}>
      <PlusIcon />
      {label}
    </button>
  )
}

type RowToolsProps = {
  index: number
  count: number
  onMove: (delta: -1 | 1) => void
  onRemove: () => void
  label: string
  /** Adds a drag handle. Called with the signed distance to move; the row must carry the class `ed-row`. */
  onDragMove?: (delta: number) => void
}

// Move buttons are the accessible alternative to dragging: they work with a keyboard, a switch and a screen reader.
export function RowTools({ index, count, onMove, onRemove, label, onDragMove }: RowToolsProps) {
  return (
    <div className="ed-tools" role="group" aria-label={`Row tools for ${label}`}>
      {onDragMove ? <DragHandle label={label} onDrop={onDragMove} onStep={onMove} index={index} count={count} /> : null}
      <button type="button" className="ed-btn ed-btn--icon" aria-label={`Move ${label} up`} disabled={index <= 0} onClick={() => onMove(-1)}>
        <ArrowUpIcon />
      </button>
      <button
        type="button"
        className="ed-btn ed-btn--icon"
        aria-label={`Move ${label} down`}
        disabled={index >= count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDownIcon />
      </button>
      <button type="button" className="ed-btn ed-btn--icon ed-btn--danger" aria-label={`Remove ${label}`} onClick={onRemove}>
        <TrashIcon />
      </button>
    </div>
  )
}

type SectionBarProps = {
  id: string
  title: string
  count?: number
  hidden: boolean
  onToggleHidden: () => void
}

export function SectionBar({ id, title, count, hidden, onToggleHidden }: SectionBarProps) {
  return (
    <div className="ed-sectionbar">
      <h2 id={id} className="sheet-section__title ed-sectionbar__title">
        {title}
        {count === undefined ? null : <span className="ed-sectionbar__count"> ({count} total)</span>}
      </h2>
      <button type="button" className="ed-btn ed-sectionbar__toggle" aria-pressed={hidden} onClick={onToggleHidden}>
        {hidden ? <EyeOffIcon /> : <EyeIcon />}
        {hidden ? 'Show on sheet' : 'Hide on sheet'}
      </button>
    </div>
  )
}

export function HiddenNotice({ name, onShow }: { name: string; onShow: () => void }) {
  return (
    <div className="ed-hidden" role="note">
      <p>{name} will be hidden on this call sheet.</p>
      <button type="button" className="ed-btn" onClick={onShow}>
        Show on call sheet
      </button>
    </div>
  )
}
