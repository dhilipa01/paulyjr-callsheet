import { describe, expect, it } from 'vitest'
import { makeSheet } from './fixture'
import { clearDraft, DRAFT_KEY, loadDraft, saveDraft } from './persistence'

const fakeStorage = (initial: Record<string, string> = {}): Storage => {
  const data = { ...initial }
  return {
    get length() {
      return Object.keys(data).length
    },
    clear: () => Object.keys(data).forEach((k) => delete data[k]),
    getItem: (k) => data[k] ?? null,
    key: (i) => Object.keys(data)[i] ?? null,
    removeItem: (k) => {
      delete data[k]
    },
    setItem: (k, v) => {
      data[k] = v
    },
  }
}

const throwing = (): Storage => ({
  ...fakeStorage(),
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('quota')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
})

describe('draft persistence', () => {
  it('round-trips a sheet under the versioned key', () => {
    const storage = fakeStorage()
    const sheet = makeSheet()
    expect(saveDraft(sheet, storage)).toBe(true)
    const stored = JSON.parse(storage.getItem(DRAFT_KEY)!)
    expect(stored.v).toBe(1)
    expect(Number.isNaN(Date.parse(stored.savedAt))).toBe(false)
    expect(loadDraft(storage)).toEqual(sheet)
  })

  it('returns null when empty, corrupt, the wrong version or invalid', () => {
    expect(loadDraft(fakeStorage())).toBeNull()
    expect(loadDraft(fakeStorage({ [DRAFT_KEY]: '{not json' }))).toBeNull()
    expect(loadDraft(fakeStorage({ [DRAFT_KEY]: 'null' }))).toBeNull()
    expect(loadDraft(fakeStorage({ [DRAFT_KEY]: JSON.stringify({ v: 2, sheet: makeSheet() }) }))).toBeNull()
    const bad = makeSheet()
    bad.doc.dayNo = 99
    expect(loadDraft(fakeStorage({ [DRAFT_KEY]: JSON.stringify({ v: 1, sheet: bad }) }))).toBeNull()
    expect(loadDraft(fakeStorage({ [DRAFT_KEY]: JSON.stringify({ v: 1 }) }))).toBeNull()
  })

  it('clears the draft', () => {
    const storage = fakeStorage()
    saveDraft(makeSheet(), storage)
    clearDraft(storage)
    expect(storage.getItem(DRAFT_KEY)).toBeNull()
  })

  it('never throws when storage is blocked, full or missing', () => {
    const sheet = makeSheet()
    expect(loadDraft(throwing())).toBeNull()
    expect(saveDraft(sheet, throwing())).toBe(false)
    expect(() => clearDraft(throwing())).not.toThrow()
    expect(saveDraft(sheet, undefined)).toBe(false)
    expect(loadDraft(undefined)).toBeNull()
  })
})
