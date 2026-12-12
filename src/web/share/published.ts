export const PUBLISHED_KEY = 'paulyjr.published.v1'

export type Published = { id: string; editToken: string; rev: number }

export const ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/
export const TOKEN_PATTERN = /^[A-Za-z0-9_-]{16,64}$/

const defaultStorage = (): Storage | undefined => {
  try {
    return globalThis.localStorage
  } catch {
    return undefined
  }
}

const valid = (p: Published) => ID_PATTERN.test(p.id) && TOKEN_PATTERN.test(p.editToken) && Number.isInteger(p.rev) && p.rev >= 1

// Nothing here logs: the edit token must never reach a console or an error message.
export function loadPublished(storage: Storage | undefined = defaultStorage()): Published | null {
  try {
    const raw = storage?.getItem(PUBLISHED_KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const r = parsed as Record<string, unknown>
    if (typeof r.id !== 'string' || typeof r.editToken !== 'string' || typeof r.rev !== 'number') return null
    const found = { id: r.id, editToken: r.editToken, rev: r.rev }
    return valid(found) ? found : null
  } catch {
    return null
  }
}

export function savePublished(value: Published, storage: Storage | undefined = defaultStorage()): boolean {
  try {
    if (!storage || !valid(value)) return false
    storage.setItem(PUBLISHED_KEY, JSON.stringify({ id: value.id, editToken: value.editToken, rev: value.rev }))
    return true
  } catch {
    return false
  }
}

export function clearPublished(storage: Storage | undefined = defaultStorage()): void {
  try {
    storage?.removeItem(PUBLISHED_KEY)
  } catch {
    // Nothing to clear if storage is unavailable.
  }
}
