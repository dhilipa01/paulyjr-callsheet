import { parseSheet, type Sheet } from '../../core/schema'

export const DRAFT_KEY = 'paulyjr.draft.v1'

// Storage can be missing, blocked or full (private windows, strict settings), so every access is guarded.
// Nothing here logs: a draft may hold private contact details.
const defaultStorage = (): Storage | undefined => {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

export function loadDraft(storage: Storage | undefined = defaultStorage()): Sheet | null {
  try {
    const raw = storage?.getItem(DRAFT_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const record = parsed as Record<string, unknown>
    if (record.v !== 1) return null
    const result = parseSheet(record.sheet)
    return result.ok ? result.data : null
  } catch {
    return null
  }
}

// Returns whether the draft was stored, so the editor can say when changes are not kept on this device.
export function saveDraft(sheet: Sheet, storage: Storage | undefined = defaultStorage()): boolean {
  try {
    if (!storage) return false
    storage.setItem(DRAFT_KEY, JSON.stringify({ v: 1, savedAt: new Date().toISOString(), sheet }))
    return true
  } catch {
    return false
  }
}

export function clearDraft(storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(DRAFT_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
