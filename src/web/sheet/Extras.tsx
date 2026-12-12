import { useState } from 'react'
import type { JSX } from 'react'
import { formatCall } from '../../core/time'
import { totalExtras } from '../../core/totals'
import type { Doc } from '../../core/schema'
import {
  AddRow,
  blankRow,
  dragMoveAction,
  EditSheet,
  HiddenNotice,
  LIST_LIMITS,
  NumberField,
  RowTools,
  SectionBar,
  TextField,
  TimeField,
  useEditor,
} from '../editor'
import type { EditorContextValue } from '../editor'
import type { SectionProps } from './contract'
import './People.css'
import './TalentExtras.css'

type ExtraRow = Doc['extras'][number]

function ReadCells({
  extra,
  hour12,
  className = '',
}: {
  extra: ExtraRow
  hour12: boolean
  className?: string
}): JSX.Element {
  const cls = (base: string) => (className ? `${base} ${className}` : base)
  return (
    <>
      <div role="cell" className={cls('people__qty')}>
        <span className="people__label" aria-hidden="true">
          Qty
        </span>
        <span className="num">{extra.qty}</span>
      </div>
      <div role="cell" className={cls('people__name')}>
        {extra.character}
        {extra.optional ? (
          <>
            {' '}
            <span className="chip">Optional</span>
          </>
        ) : null}
      </div>
      <div role="cell" className={cls('people__time')}>
        <span className="people__label" aria-hidden="true">
          Call
        </span>
        <span className="time">{formatCall(extra.call, { hour12 })}</span>
      </div>
      <div role="cell" className={cls('people__time')}>
        <span className="people__label" aria-hidden="true">
          On set
        </span>
        <span className="time">{formatCall(extra.onSet, { hour12 })}</span>
      </div>
    </>
  )
}

function TotalRow({ total }: { total: number }): JSX.Element {
  return (
    <div role="row" className="people__row people__row--total te-total">
      <div role="cell" className="people__qty">
        <span className="num">{total}</span>
      </div>
      <div role="cell" className="people__name">
        Total
      </div>
    </div>
  )
}

export function Extras({ doc, hour12 }: SectionProps): JSX.Element | null {
  const ed = useEditor()
  if (ed) return <ExtrasEditor ed={ed} />
  if (doc.extras.length === 0) return null
  const total = totalExtras(doc)

  return (
    <section className="sheet-section extras" aria-labelledby="extras-title">
      <h2 id="extras-title" className="sheet-section__title">
        Extras and atmosphere ({total} total)
      </h2>
      <div className="people" role="table" aria-label="Extras">
        <div className="people__head" role="rowgroup">
          <div role="row" className="people__row people__row--head">
            <div role="columnheader">Qty</div>
            <div role="columnheader">Character</div>
            <div role="columnheader">Call</div>
            <div role="columnheader">On set</div>
          </div>
        </div>
        <div className="people__body" role="rowgroup">
          {doc.extras.map((extra) => (
            <div key={extra.id} role="row" className="people__row">
              <ReadCells extra={extra} hour12={hour12} />
            </div>
          ))}
          <TotalRow total={total} />
        </div>
      </div>
    </section>
  )
}

function OptionalCheck({
  checked,
  onChange,
  label,
}: {
  checked: boolean
  onChange: (value: boolean) => void
  label: string
}): JSX.Element {
  return (
    <label className="te-check">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>
        Optional<span className="sr-only"> ({label})</span>
      </span>
    </label>
  )
}

function Stack({ caption, children }: { caption: string; children: JSX.Element }): JSX.Element {
  return (
    <div className="te-stack">
      <span className="te-stack__caption" aria-hidden="true">
        {caption}
      </span>
      {children}
    </div>
  )
}

function ExtrasEditor({ ed }: { ed: EditorContextValue }): JSX.Element {
  const { sheet, dispatch, hour12 } = ed
  const { extras, hidden } = sheet.doc
  const isHidden = hidden.includes('extras')
  const total = totalExtras(sheet.doc)
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = extras.find((extra) => extra.id === editingId)

  const update = (id: string, patch: Partial<Omit<ExtraRow, 'id'>>) =>
    dispatch({ type: 'updateRow', section: 'extras', id, patch })
  const move = (id: string, delta: -1 | 1) => dispatch({ type: 'moveRow', section: 'extras', id, delta })
  const remove = (id: string) => {
    setEditingId(null)
    dispatch({ type: 'removeRow', section: 'extras', id })
  }
  const toggle = () => dispatch({ type: 'toggleHidden', section: 'extras' })

  return (
    <section className="sheet-section extras" aria-labelledby="extras-title">
      <SectionBar id="extras-title" title="Extras and atmosphere" count={total} hidden={isHidden} onToggleHidden={toggle} />
      {isHidden ? (
        <div className="no-print">
          <HiddenNotice name="Extras grid" onShow={toggle} />
        </div>
      ) : null}
      {extras.length > 0 ? (
        <div
          className={isHidden ? 'people people--editing te-hidden-table' : 'people people--editing'}
          role="table"
          aria-label="Extras"
        >
          <div className="people__head" role="rowgroup">
            <div role="row" className="people__row people__row--head">
              <div role="columnheader">Qty</div>
              <div role="columnheader">Character</div>
              <div role="columnheader">Call</div>
              <div role="columnheader">On set</div>
              <div role="columnheader" className="te-wide-only">
                Optional
              </div>
              <div role="columnheader" className="te-wide-only no-print">
                Tools
              </div>
            </div>
          </div>
          <div className="people__body" role="rowgroup">
            {extras.map((extra, index) => (
              <div key={extra.id} role="row" className="people__row ed-row">
                <ReadCells extra={extra} hour12={hour12} className="te-phone-only" />
                <button
                  type="button"
                  className="ed-btn te-edit-button te-phone-only no-print"
                  aria-label={`Edit ${extra.character}`}
                  onClick={() => setEditingId(extra.id)}
                >
                  Edit
                </button>

                <div role="cell" className="te-wide-only">
                  <NumberField
                    value={extra.qty}
                    label={`Quantity of ${extra.character}`}
                    onChange={(qty) => update(extra.id, { qty })}
                  />
                </div>
                <div role="cell" className="te-wide-only">
                  <TextField
                    value={extra.character}
                    label={`Character of ${extra.character}`}
                    required
                    maxLength={120}
                    onChange={(character) => update(extra.id, { character })}
                  />
                </div>
                <div role="cell" className="te-wide-only">
                  <TimeField
                    value={extra.call}
                    hour12={hour12}
                    label={`Call for ${extra.character}`}
                    allowNone={false}
                    onChange={(call) => update(extra.id, { call })}
                  />
                </div>
                <div role="cell" className="te-wide-only">
                  <TimeField
                    value={extra.onSet}
                    hour12={hour12}
                    label={`On set for ${extra.character}`}
                    allowNone={false}
                    onChange={(onSet) => update(extra.id, { onSet })}
                  />
                </div>
                <div role="cell" className="te-wide-only">
                  <OptionalCheck
                    checked={extra.optional === true}
                    label={extra.character}
                    onChange={(optional) => update(extra.id, { optional: optional || undefined })}
                  />
                </div>
                <div role="cell" className="te-wide-only no-print">
                  <RowTools
                    index={index}
                    count={extras.length}
                    label={extra.character}
                    onMove={(delta) => move(extra.id, delta)}
                    onDragMove={(delta) => dispatch(dragMoveAction('extras', extra.id, delta))}
                    onRemove={() => remove(extra.id)}
                  />
                </div>
              </div>
            ))}
            <TotalRow total={total} />
          </div>
        </div>
      ) : null}
      {extras.length < LIST_LIMITS.extras ? (
        <div className="te-add no-print">
          <AddRow
            label="Add extra"
            onClick={() => dispatch({ type: 'addRow', section: 'extras', row: blankRow('extras', sheet) })}
          />
        </div>
      ) : null}

      <EditSheet open={editing !== undefined} onClose={() => setEditingId(null)} title={editing?.character ?? 'Extra'}>
        {editing ? (
          <>
            <Stack caption="Quantity">
              <NumberField value={editing.qty} label="Quantity" onChange={(qty) => update(editing.id, { qty })} />
            </Stack>
            <Stack caption="Character">
              <TextField
                value={editing.character}
                label="Character"
                required
                maxLength={120}
                onChange={(character) => update(editing.id, { character })}
              />
            </Stack>
            <Stack caption="Call">
              <TimeField
                value={editing.call}
                hour12={hour12}
                label="Call"
                allowNone={false}
                onChange={(call) => update(editing.id, { call })}
              />
            </Stack>
            <Stack caption="On set">
              <TimeField
                value={editing.onSet}
                hour12={hour12}
                label="On set"
                allowNone={false}
                onChange={(onSet) => update(editing.id, { onSet })}
              />
            </Stack>
            <OptionalCheck
              checked={editing.optional === true}
              label={editing.character}
              onChange={(optional) => update(editing.id, { optional: optional || undefined })}
            />
            <div className="te-sheet-tools">
              <RowTools
                index={extras.findIndex((e) => e.id === editing.id)}
                count={extras.length}
                label={editing.character}
                onMove={(delta) => move(editing.id, delta)}
                onRemove={() => remove(editing.id)}
              />
              <button type="button" className="ed-btn ed-btn--danger" onClick={() => remove(editing.id)}>
                Remove
              </button>
            </div>
          </>
        ) : null}
      </EditSheet>
    </section>
  )
}
