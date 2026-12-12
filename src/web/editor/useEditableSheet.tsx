import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Sheet } from '../../core/schema'
import { clearDraft, loadDraft, saveDraft } from './persistence'
import { reduce, type EditAction } from './state'

export type SaveState = 'saved' | 'saving' | 'unsaved' | 'unavailable'

export const UNDO_LIMIT = 30
export const SAVE_DELAY_MS = 400

export type EditableSheet = {
  sheet: Sheet
  dispatch: (action: EditAction) => void
  undo: () => void
  canUndo: boolean
  save: SaveState
  reset: () => void
}

export function useEditableSheet(initial: Sheet, storage?: Storage): EditableSheet {
  const [state, setState] = useState(() => ({ sheet: loadDraft(storage) ?? initial, past: [] as Sheet[] }))
  const [save, setSave] = useState<SaveState>('saved')
  const latest = useRef(state)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const dirty = useRef(false)

  const flush = useCallback(() => {
    clearTimeout(timer.current)
    timer.current = undefined
    if (!dirty.current) return
    dirty.current = false
    setSave(saveDraft(latest.current.sheet, storage) ? 'saved' : 'unavailable')
  }, [storage])

  const commit = useCallback(
    (next: { sheet: Sheet; past: Sheet[] }) => {
      latest.current = next
      setState(next)
      dirty.current = true
      setSave((s) => (s === 'unavailable' ? s : 'unsaved'))
      clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        setSave((s) => (s === 'unavailable' ? s : 'saving'))
        flush()
      }, SAVE_DELAY_MS)
    },
    [flush],
  )

  const dispatch = useCallback(
    (action: EditAction) => {
      const { sheet, past } = latest.current
      const next = reduce(sheet, action)
      if (next === sheet) return
      commit({ sheet: next, past: [...past, sheet].slice(-UNDO_LIMIT) })
    },
    [commit],
  )

  const undo = useCallback(() => {
    const { past } = latest.current
    const previous = past.at(-1)
    if (!previous) return
    commit({ sheet: previous, past: past.slice(0, -1) })
  }, [commit])

  const reset = useCallback(() => {
    clearTimeout(timer.current)
    dirty.current = false
    clearDraft(storage)
    const next = { sheet: initial, past: [] as Sheet[] }
    latest.current = next
    setState(next)
    setSave('saved')
  }, [initial, storage])

  // Leaving the page or unmounting must not lose the last 400 ms of edits.
  useEffect(() => {
    const onHide = () => flush()
    window.addEventListener('pagehide', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      flush()
    }
  }, [flush])

  return { sheet: state.sheet, dispatch, undo, canUndo: state.past.length > 0, save, reset }
}

export type EditorContextValue = EditableSheet & { editing: true; hour12: boolean }

const EditorContext = createContext<EditorContextValue | null>(null)
const DraftContext = createContext<EditableSheet | null>(null)

type ProviderProps = { initial: Sheet; hour12: boolean; editing: boolean; children: ReactNode }

// The draft always lives here; `editing` only decides whether sections see an editor.
export function EditorProvider({ initial, hour12, editing, children }: ProviderProps) {
  const editable = useEditableSheet(initial)
  const { sheet, dispatch, undo, canUndo, save, reset } = editable
  const draft = useMemo<EditableSheet>(
    () => ({ sheet, dispatch, undo, canUndo, save, reset }),
    [sheet, dispatch, undo, canUndo, save, reset],
  )
  const value = useMemo<EditorContextValue | null>(
    () => (editing ? { ...draft, editing: true, hour12 } : null),
    [editing, draft, hour12],
  )
  return (
    <DraftContext.Provider value={draft}>
      <EditorContext.Provider value={value}>{children}</EditorContext.Provider>
    </DraftContext.Provider>
  )
}

// Null outside a provider or when editing is off, so a section renders its editing UI only when `ed` exists.
export function useEditor(): EditorContextValue | null {
  return useContext(EditorContext)
}

// The live draft whether or not editing is on; null outside a provider.
export function useDraftSheet(): EditableSheet | null {
  return useContext(DraftContext)
}
