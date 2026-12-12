import type { JSX } from 'react'
import {
  AddRow,
  HiddenNotice,
  LIST_LIMITS,
  RowTools,
  SectionBar,
  TextField,
  blankRow,
  dragMoveAction,
  useEditor,
} from '../editor'
import type { EditorContextValue } from '../editor'
import type { SectionProps } from './contract'
import './Instructions.css'

const NOTES_MAX = 500

function InstructionsView({ doc }: SectionProps): JSX.Element | null {
  if (doc.instructions.length === 0) return null
  return (
    <section
      className="sheet-section instructions"
      aria-labelledby="instructions-title"
    >
      <h2 id="instructions-title" className="sheet-section__title">
        Special instructions
      </h2>
      <div className="instructions__head" aria-hidden="true">
        <span>Department</span>
        <span>Notes</span>
      </div>
      <dl className="instructions__list">
        {doc.instructions.map((item) => (
          <div key={item.id} className="instructions__item">
            <dt className="instructions__dept">{item.dept}</dt>
            <dd className="instructions__notes">{item.notes}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

function InstructionsEditor({ ed }: { ed: EditorContextValue }): JSX.Element {
  const doc = ed.sheet.doc
  const items = doc.instructions
  const hidden = doc.hidden.includes('instructions')
  const toggle = () => ed.dispatch({ type: 'toggleHidden', section: 'instructions' })
  return (
    <section
      className="sheet-section instructions instructions--editing"
      aria-labelledby="instructions-title"
    >
      <SectionBar
        id="instructions-title"
        title="Special instructions"
        count={items.length}
        hidden={hidden}
        onToggleHidden={toggle}
      />
      {hidden ? <HiddenNotice name="Special instructions" onShow={toggle} /> : null}
      <div className={hidden ? 'instructions__edit instructions__edit--hidden' : 'instructions__edit'}>
        <div className="instructions__head no-print" aria-hidden="true">
          <span>Department</span>
          <span>Notes</span>
          <span />
        </div>
        {items.map((item, index) => {
          const patch = (change: { dept?: string; notes?: string }) =>
            ed.dispatch({ type: 'updateRow', section: 'instructions', id: item.id, patch: change })
          const left = NOTES_MAX - item.notes.length
          return (
            <div key={item.id} className="instructions__row ed-row">
              <div className="instructions__field" data-label="Department">
                <TextField
                  label={`Department for ${item.dept}`}
                  value={item.dept}
                  required
                  maxLength={120}
                  onChange={(dept) => patch({ dept })}
                />
              </div>
              <div className="instructions__field" data-label="Notes">
                <TextField
                  label={`Notes for ${item.dept}`}
                  value={item.notes}
                  required
                  multiline
                  maxLength={NOTES_MAX}
                  onChange={(notes) => patch({ notes })}
                />
                <p className="instructions__counter no-print" aria-live="polite">
                  {left} {left === 1 ? 'character' : 'characters'} left
                </p>
              </div>
              <div className="instructions__tools no-print">
                <RowTools
                  index={index}
                  count={items.length}
                  label={item.dept}
                  onMove={(delta) =>
                    ed.dispatch({ type: 'moveRow', section: 'instructions', id: item.id, delta })
                  }
                  onDragMove={(delta) => ed.dispatch(dragMoveAction('instructions', item.id, delta))}
                  onRemove={() =>
                    ed.dispatch({ type: 'removeRow', section: 'instructions', id: item.id })
                  }
                />
              </div>
            </div>
          )
        })}
        {items.length >= LIST_LIMITS.instructions ? null : (
          <div className="no-print">
            <AddRow
              label="Add department notes"
              onClick={() =>
                ed.dispatch({
                  type: 'addRow',
                  section: 'instructions',
                  row: blankRow('instructions', ed.sheet),
                })
              }
            />
          </div>
        )}
      </div>
    </section>
  )
}

export function Instructions(props: SectionProps): JSX.Element | null {
  const ed = useEditor()
  return ed ? <InstructionsEditor ed={ed} /> : <InstructionsView {...props} />
}
