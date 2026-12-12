import { describe, expect, it } from 'vitest'
import { clearPublished, loadPublished, PUBLISHED_KEY, savePublished } from './published'

const fake = (): Storage => {
  const data = new Map<string, string>()
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
    clear: () => data.clear(),
    key: () => null,
    get length() {
      return data.size
    },
  }
}
const good = { id: 'abc-123', editToken: 'abcdefghijklmnopqrstuv', rev: 2 }
const broken: Storage = {
  getItem: () => {
    throw new Error('blocked')
  },
  setItem: () => {
    throw new Error('blocked')
  },
  removeItem: () => {
    throw new Error('blocked')
  },
  clear: () => {},
  key: () => null,
  length: 0,
}

describe('published', () => {
  it('round trips a valid record', () => {
    const s = fake()
    expect(savePublished(good, s)).toBe(true)
    expect(loadPublished(s)).toEqual(good)
    clearPublished(s)
    expect(loadPublished(s)).toBeNull()
  })
  it('refuses invalid values on save and load', () => {
    const s = fake()
    expect(savePublished({ ...good, id: 'a/b' }, s)).toBe(false)
    expect(savePublished({ ...good, editToken: 'short' }, s)).toBe(false)
    s.setItem(PUBLISHED_KEY, '{nope')
    expect(loadPublished(s)).toBeNull()
    s.setItem(PUBLISHED_KEY, JSON.stringify({ ...good, rev: 'x' }))
    expect(loadPublished(s)).toBeNull()
    s.setItem(PUBLISHED_KEY, JSON.stringify({ ...good, editToken: 'has space and more chars' }))
    expect(loadPublished(s)).toBeNull()
  })
  it('survives unavailable storage', () => {
    expect(loadPublished(broken)).toBeNull()
    expect(savePublished(good, broken)).toBe(false)
    expect(() => clearPublished(broken)).not.toThrow()
    expect(savePublished(good, undefined)).toBe(false)
  })
})
