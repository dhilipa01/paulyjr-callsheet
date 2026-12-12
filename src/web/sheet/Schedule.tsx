import { useLayoutEffect, useRef, useState, type FocusEvent } from 'react'
import type { Call } from '../../core/call'
import type { Doc } from '../../core/schema'
import { formatCall, sortByCall } from '../../core/time'
import {
  AddRow,
  EditSheet,
  HiddenNotice,
  LIST_LIMITS,
  SectionBar,
  TextField,
  TimeField,
  blankRow,
  useEditor,
  type EditorContextValue,
} from '../editor'
import { TrashIcon } from '../editor/icons'
import { useModal } from '../editor/useModal'
import type { SectionProps } from './contract'
import './Schedule.css'

type Scene = Doc['scenes'][number]

function names(scene: Scene, doc: Doc): string {
  const characters = new Map(doc.talent.map((t) => [t.id, t.character]))
  return scene.castIds
    .map((id) => characters.get(id))
    .filter((c): c is string => c !== undefined)
    .join(', ')
}

function RowCells({ scene, doc, hour12 }: { scene: Scene; doc: Doc; hour12: boolean }) {
  const cast = names(scene, doc)
  const location = doc.locations.find((l) => l.id === scene.locationId)?.name
  const time = <span className="time">{formatCall(scene.call, { hour12 })}</span>

  return (
    <>
      <div role="cell" className="schedule__cell schedule__time">
        {scene.call.k === 'oc' ? <span className="chip chip--oc">{time}</span> : time}
      </div>
      <div role="none" className="schedule__what">
        <div role="cell" className="schedule__cell schedule__sc">
          {scene.no}
        </div>
        <div role="cell" className="schedule__cell schedule__dn">
          {scene.dn === 'D' ? <span className="chip chip--day">Day</span> : null}
          {scene.dn === 'N' ? <span className="chip chip--night">Night</span> : null}
        </div>
        <div role="cell" className="schedule__cell schedule__desc">
          {scene.kind === 'move' ? <strong className="schedule__move">Move</strong> : null}
          {scene.desc}
        </div>
      </div>
      <div role="none" className="schedule__who">
        <div role="cell" className="schedule__cell schedule__cast">
          {cast ? (
            <>
              <span className="schedule__label">Cast: </span>
              {cast}
            </>
          ) : null}
        </div>
        <div role="cell" className="schedule__cell schedule__loc">
          {location ? (
            <>
              <span className="schedule__label">Location: </span>
              {location}
            </>
          ) : null}
        </div>
      </div>
    </>
  )
}

function Row({ scene, doc, hour12 }: { scene: Scene; doc: Doc; hour12: boolean }) {
  return (
    <div role="row" className={`schedule__row schedule__row--${scene.kind}`}>
      <RowCells scene={scene} doc={doc} hour12={hour12} />
    </div>
  )
}

export function Schedule({ doc, hour12 }: SectionProps) {
  const ed = useEditor()
  if (ed) return <EditSchedule ed={ed} />
  if (doc.scenes.length === 0) return null
  const rows = sortByCall(doc.scenes, (s) => s.call)

  return (
    <section className="sheet-section schedule" aria-labelledby="schedule-title">
      <h2 id="schedule-title" className="sheet-section__title">
        Schedule
      </h2>
      <div role="table" className="schedule__table" aria-labelledby="schedule-title">
        <div role="row" className="schedule__head">
          <div role="columnheader">Time</div>
          <div role="columnheader">Sc</div>
          <div role="columnheader">D/N</div>
          <div role="columnheader">Description</div>
          <div role="columnheader">Cast</div>
          <div role="columnheader">Location</div>
        </div>
        {rows.map((scene) => (
          <Row key={scene.id} scene={scene} doc={doc} hour12={hour12} />
        ))}
      </div>
    </section>
  )
}

const KIND_TITLE = { scene: 'Edit scene', note: 'Edit note', move: 'Edit move' } as const
const KIND_NAME = { scene: 'scene', note: 'note', move: 'move' } as const

function rowName(scene: Scene): string {
  const base = scene.kind === 'scene' ? `scene ${scene.no ?? ''}`.trim() : KIND_NAME[scene.kind]
  const text = scene.desc.trim().slice(0, 30)
  return text ? `${base}, ${text}` : base
}

type Patch = Partial<Omit<Scene, 'id'>>

function NoteIcon() {
  return (
    <svg className="schedule__noteicon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 3h10l4 4v14H5z" />
      <path d="M9 11h6M9 15h6" />
    </svg>
  )
}

function DayNightSelect({ scene, onChange }: { scene: Scene; onChange: (patch: Patch) => void }) {
  return (
    <label className="schedule__select">
      <span className="sr-only">Day or night</span>
      <select
        className="ed-field__control"
        value={scene.dn ?? ''}
        onChange={(e) => onChange({ dn: e.target.value === 'D' || e.target.value === 'N' ? e.target.value : undefined })}
      >
        <option value="">None</option>
        <option value="D">Day</option>
        <option value="N">Night</option>
      </select>
    </label>
  )
}

function LocationSelect({ scene, doc, onChange }: { scene: Scene; doc: Doc; onChange: (patch: Patch) => void }) {
  return (
    <label className="schedule__select">
      <span className="sr-only">Location</span>
      <select
        className="ed-field__control"
        value={scene.locationId ?? ''}
        onChange={(e) => onChange({ locationId: e.target.value || undefined })}
      >
        <option value="">None</option>
        {doc.locations.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </select>
    </label>
  )
}

function CastChecks({ scene, doc, onChange }: { scene: Scene; doc: Doc; onChange: (patch: Patch) => void }) {
  if (doc.talent.length === 0) return <p className="schedule__nocast">No talent yet. Add people in the Talent section.</p>
  return (
    <>
      {doc.talent.map((t) => (
        <label key={t.id} className="ed-check">
          <input
            type="checkbox"
            checked={scene.castIds.includes(t.id)}
            onChange={(e) =>
              onChange({ castIds: e.target.checked ? [...scene.castIds, t.id] : scene.castIds.filter((c) => c !== t.id) })
            }
          />
          {t.character || t.name}
        </label>
      ))}
    </>
  )
}

function CastDialog({ scene, doc, onChange, onClose }: { scene: Scene; doc: Doc; onChange: (patch: Patch) => void; onClose: () => void }) {
  const modal = useModal(onClose)
  return (
    <dialog {...modal} className="ed-dialog schedule__castdialog" aria-label="Cast">
      <div className="ed-dialog__body">
        <h2 className="ed-dialog__title">Cast</h2>
        <CastChecks scene={scene} doc={doc} onChange={onChange} />
        <div className="ed-dialog__actions">
          <button type="button" className="ed-btn ed-btn--primary" onClick={() => modal.ref.current?.close()}>
            Done
          </button>
        </div>
      </div>
    </dialog>
  )
}

function CastButton({ scene, doc, onChange }: { scene: Scene; doc: Doc; onChange: (patch: Patch) => void }) {
  const [open, setOpen] = useState(false)
  const list = names(scene, doc)
  return (
    <>
      <button type="button" className="ed-btn schedule__castbtn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <span className="sr-only">Cast: </span>
        {list || 'Cast'}
      </button>
      {open ? <CastDialog scene={scene} doc={doc} onChange={onChange} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function RemoveButton({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button type="button" className="ed-btn ed-btn--icon ed-btn--danger" aria-label={`Remove ${label}`} onClick={onRemove}>
      <TrashIcon />
    </button>
  )
}

type EditRowProps = { scene: Scene; doc: Doc; ed: EditorContextValue }

function EditRow({ scene, doc, ed }: EditRowProps) {
  const [sheetOpen, setSheetOpen] = useState(false)
  const { dispatch, hour12 } = ed
  const update = (patch: Patch) => dispatch({ type: 'updateRow', section: 'scenes', id: scene.id, patch })
  const remove = () => dispatch({ type: 'removeRow', section: 'scenes', id: scene.id })
  const name = rowName(scene)
  const isScene = scene.kind === 'scene'
  // The row editor shows short visible labels; the inline fields need the row name to be told apart.
  const timeField = (label: string) => (
    <TimeField value={scene.call} onChange={(call: Call) => update({ call })} hour12={hour12} label={label} allowNone={false} allowOnCall />
  )
  const descField = (label: string) => (
    <TextField value={scene.desc} onChange={(desc) => update({ desc })} label={label} multiline required maxLength={500} />
  )
  const noField = (label: string) => (
    <TextField value={scene.no ?? ''} onChange={(no) => update({ no: no || undefined })} label={label} maxLength={8} />
  )

  return (
    <div role="row" className={`schedule__row schedule__row--${scene.kind}`}>
      <div role="none" className="schedule__phone">
        <RowCells scene={scene} doc={doc} hour12={hour12} />
        <button type="button" className="ed-btn schedule__editbtn no-print" aria-label={`Edit ${name}`} onClick={() => setSheetOpen(true)}>
          Edit
        </button>
        <EditSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title={KIND_TITLE[scene.kind]}>
          {timeField('Time')}
          {isScene ? noField('Scene number') : null}
          {isScene ? <DayNightSelect scene={scene} onChange={update} /> : null}
          {descField('Description')}
          {isScene ? (
            <fieldset className="schedule__fieldset">
              <legend>Cast</legend>
              <CastChecks scene={scene} doc={doc} onChange={update} />
            </fieldset>
          ) : null}
          {isScene ? <LocationSelect scene={scene} doc={doc} onChange={update} /> : null}
          <button type="button" className="ed-btn ed-btn--danger" onClick={remove}>
            Remove
          </button>
        </EditSheet>
      </div>
      <div role="none" className="schedule__wide no-print">
        <div role="cell" className="schedule__cell schedule__time">
          {timeField(`Time for ${name}`)}
        </div>
        <div role="cell" className="schedule__cell schedule__sc">
          {isScene ? noField(`Scene number for ${name}`) : null}
        </div>
        <div role="cell" className="schedule__cell schedule__dn">
          {isScene ? <DayNightSelect scene={scene} onChange={update} /> : null}
        </div>
        <div role="cell" className="schedule__cell schedule__desc">
          {scene.kind === 'note' ? (
            <span className="schedule__kind">
              <NoteIcon />
              <span className="sr-only">Note</span>
            </span>
          ) : null}
          {scene.kind === 'move' ? <strong className="schedule__kind">Move</strong> : null}
          {descField(`Description for ${name}`)}
        </div>
        <div role="cell" className="schedule__cell schedule__cast">
          {isScene ? <CastButton scene={scene} doc={doc} onChange={update} /> : null}
        </div>
        <div role="cell" className="schedule__cell schedule__loc">
          {isScene ? <LocationSelect scene={scene} doc={doc} onChange={update} /> : null}
        </div>
        {/* No move buttons: the list follows call time, so the order is set by the time field. */}
        <div role="cell" className="schedule__cell schedule__tools">
          <RemoveButton label={name} onRemove={remove} />
        </div>
      </div>
    </div>
  )
}

// While a dialog is open the order is frozen: re-sorting would move the row's DOM node and
// a node removed from the document closes its open dialog.
function useStableOrder(rows: Scene[]) {
  const [frozen, setFrozen] = useState<string[] | null>(null)
  const lastFocused = useRef<HTMLElement | null>(null)
  const sorted = sortByCall(rows, (s) => s.call)
  let ordered = sorted
  if (frozen) {
    const byId = new Map(sorted.map((s) => [s.id, s]))
    const kept = frozen.flatMap((id) => byId.get(id) ?? [])
    ordered = [...kept, ...sorted.filter((s) => !frozen.includes(s.id))]
  }
  const order = ordered.map((s) => s.id).join()

  // A reorder can drop focus to the body; give it back to the control being used.
  useLayoutEffect(() => {
    const el = lastFocused.current
    if (el && el.isConnected && document.activeElement === document.body) el.focus({ preventScroll: true })
  }, [order])

  const onFocus = (e: FocusEvent<HTMLElement>) => {
    const target = e.target
    const inDialog = target.closest('dialog') !== null
    if (!inDialog) lastFocused.current = target
    if (inDialog && !frozen) setFrozen(ordered.map((s) => s.id))
    if (!inDialog && frozen) setFrozen(null)
  }
  return { ordered, onFocus }
}

function EditSchedule({ ed }: { ed: EditorContextValue }) {
  const doc = ed.sheet.doc
  const hidden = doc.hidden.includes('schedule')
  const { ordered, onFocus } = useStableOrder(doc.scenes)
  const full = doc.scenes.length >= LIST_LIMITS.scenes
  const count = doc.scenes.filter((s) => s.kind === 'scene').length
  const toggle = () => ed.dispatch({ type: 'toggleHidden', section: 'schedule' })

  const add = (kind: Scene['kind'], desc: string) => {
    const row = blankRow('scenes', ed.sheet)
    ed.dispatch({ type: 'addRow', section: 'scenes', row: { ...row, kind, desc } })
  }

  return (
    <section className="sheet-section schedule schedule--edit" aria-labelledby="schedule-title">
      <SectionBar id="schedule-title" title="Schedule" count={count} hidden={hidden} onToggleHidden={toggle} />
      {hidden ? <HiddenNotice name="Schedule" onShow={toggle} /> : null}
      <div className={hidden ? 'schedule__dim' : undefined}>
        <div role="table" className="schedule__table" aria-labelledby="schedule-title" onFocus={onFocus}>
          <div role="row" className="schedule__head">
            <div role="columnheader">Time</div>
            <div role="columnheader">Sc</div>
            <div role="columnheader">D/N</div>
            <div role="columnheader">Description</div>
            <div role="columnheader">Cast</div>
            <div role="columnheader">Location</div>
            <div role="columnheader" className="schedule__toolhead">
              <span className="sr-only">Remove</span>
            </div>
          </div>
          {ordered.map((scene) => (
            <EditRow key={scene.id} scene={scene} doc={doc} ed={ed} />
          ))}
        </div>
        <p className="schedule__ordernote muted no-print">Rows are ordered by call time. Change a time to move a row.</p>
        <div className="schedule__adds no-print">
          {full ? (
            <p className="schedule__limit">The schedule is full ({LIST_LIMITS.scenes} rows).</p>
          ) : (
            <>
              <AddRow label="Add scene" onClick={() => add('scene', 'New scene')} />
              <AddRow label="Add note" onClick={() => add('note', 'Lunch')} />
              <AddRow label="Add company move" onClick={() => add('move', 'Company move')} />
            </>
          )}
        </div>
      </div>
    </section>
  )
}
