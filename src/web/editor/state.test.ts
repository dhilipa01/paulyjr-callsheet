import { describe, expect, it } from 'vitest'
import { parseSheet, type Sheet } from '../../core/schema'
import { makeSheet } from './fixture'
import { blankRow, LIST_LIMITS, newId, reduce, type EditAction, type ListSection } from './state'

const valid = (sheet: Sheet) => {
  const result = parseSheet(sheet)
  expect(result.ok, JSON.stringify(result.ok ? [] : result.issues)).toBe(true)
}

const sections: ListSection[] = ['keyTimes', 'locations', 'scenes', 'talent', 'extras', 'crew', 'instructions']

describe('newId', () => {
  it('matches the schema id pattern and is unique', () => {
    const ids = Array.from({ length: 200 }, () => newId('talent'))
    expect(new Set(ids).size).toBe(200)
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]{1,64}$/)
  })
  it('strips unsafe prefix characters and caps the length', () => {
    expect(newId('a b/c!')).toMatch(/^abc-/)
    expect(newId('x'.repeat(200)).length).toBeLessThanOrEqual(64)
    expect(newId('!!!')).toMatch(/^id-/)
  })
})

describe('reduce', () => {
  it('never mutates its input', () => {
    const sheet = makeSheet()
    const frozen = structuredClone(sheet)
    const talentId = sheet.doc.talent[0]!.id
    reduce(sheet, { type: 'setDoc', patch: { title: 'X' } })
    reduce(sheet, { type: 'removeRow', section: 'talent', id: talentId })
    reduce(sheet, { type: 'moveRow', section: 'crew', id: sheet.doc.crew[0]!.id, delta: 1 })
    reduce(sheet, { type: 'toggleHidden', section: 'extras' })
    expect(sheet).toEqual(frozen)
  })

  it('setDoc patches fields and removes optional ones given undefined', () => {
    const sheet = makeSheet()
    const next = reduce(sheet, { type: 'setDoc', patch: { title: 'New title', note: undefined, draft: true } })
    expect(next.doc.title).toBe('New title')
    expect('note' in next.doc).toBe(false)
    expect(next.doc.draft).toBe(true)
    valid(next)
  })

  it('setDoc keeps dayNo within dayTotal', () => {
    const sheet = makeSheet()
    const up = reduce(sheet, { type: 'setDoc', patch: { dayNo: 9 } })
    expect(up.doc.dayTotal).toBe(9)
    const down = reduce(up, { type: 'setDoc', patch: { dayTotal: 3 } })
    expect(down.doc.dayNo).toBe(3)
    valid(up)
    valid(down)
  })

  it('addRow appends and ignores duplicate ids, including across talent and crew', () => {
    const sheet = makeSheet()
    const row = blankRow('talent', sheet)
    const once = reduce(sheet, { type: 'addRow', section: 'talent', row })
    expect(once.doc.talent.at(-1)).toEqual(row)
    expect(reduce(once, { type: 'addRow', section: 'talent', row })).toBe(once)
    const clash = { ...blankRow('crew', once), id: row.id }
    expect(reduce(once, { type: 'addRow', section: 'crew', row: clash })).toBe(once)
    valid(once)
  })

  it('addRow stops at the schema limit', () => {
    let sheet = makeSheet()
    for (let i = 0; i < LIST_LIMITS.keyTimes + 5; i++) {
      sheet = reduce(sheet, { type: 'addRow', section: 'keyTimes', row: blankRow('keyTimes', sheet) })
    }
    expect(sheet.doc.keyTimes).toHaveLength(LIST_LIMITS.keyTimes)
    valid(sheet)
  })

  it('updateRow merges, never changes the id, and removes undefined fields', () => {
    const sheet = makeSheet()
    const scene = sheet.doc.scenes.find((s) => s.locationId)!
    const next = reduce(sheet, {
      type: 'updateRow',
      section: 'scenes',
      id: scene.id,
      patch: { desc: 'Changed', locationId: undefined, ...({ id: 'hijack' } as object) },
    })
    const after = next.doc.scenes.find((s) => s.id === scene.id)!
    expect(after.desc).toBe('Changed')
    expect('locationId' in after).toBe(false)
    expect(next.doc.scenes.some((s) => s.id === 'hijack')).toBe(false)
    valid(next)
  })

  it('updateRow on an unknown id is a no-op', () => {
    const sheet = makeSheet()
    expect(reduce(sheet, { type: 'updateRow', section: 'crew', id: 'nope', patch: { name: 'x' } })).toBe(sheet)
  })

  it('removing a talent row cascades to scenes and private', () => {
    const sheet = makeSheet()
    const scene = sheet.doc.scenes.find((s) => s.castIds.length > 0)!
    const castId = scene.castIds[0]!
    const withContact = reduce(sheet, { type: 'setContact', personId: castId, contact: { phone: '+91 98765 43210' } })
    expect(withContact.private[castId]).toBeDefined()
    const next = reduce(withContact, { type: 'removeRow', section: 'talent', id: castId })
    expect(next.doc.talent.some((t) => t.id === castId)).toBe(false)
    expect(next.doc.scenes.some((s) => s.castIds.includes(castId))).toBe(false)
    expect(castId in next.private).toBe(false)
    valid(next)
  })

  it('removing a crew row deletes its private entry', () => {
    const sheet = makeSheet()
    const id = sheet.doc.crew[0]!.id
    const withContact = reduce(sheet, { type: 'setContact', personId: id, contact: { email: 'a@example.com' } })
    const next = reduce(withContact, { type: 'removeRow', section: 'crew', id })
    expect(id in next.private).toBe(false)
    valid(next)
  })

  it('removing a location clears locationId on scenes that used it', () => {
    const sheet = makeSheet()
    const loc = sheet.doc.locations[0]!.id
    expect(sheet.doc.scenes.some((s) => s.locationId === loc)).toBe(true)
    const next = reduce(sheet, { type: 'removeRow', section: 'locations', id: loc })
    expect(next.doc.scenes.some((s) => s.locationId !== undefined)).toBe(false)
    valid(next)
  })

  it('moveRow swaps with the neighbour and is a no-op at the ends', () => {
    const sheet = makeSheet()
    const [a, b] = sheet.doc.keyTimes
    const down = reduce(sheet, { type: 'moveRow', section: 'keyTimes', id: a!.id, delta: 1 })
    expect(down.doc.keyTimes[0]!.id).toBe(b!.id)
    expect(down.doc.keyTimes[1]!.id).toBe(a!.id)
    expect(reduce(sheet, { type: 'moveRow', section: 'keyTimes', id: a!.id, delta: -1 })).toBe(sheet)
    const last = sheet.doc.keyTimes.at(-1)!
    expect(reduce(sheet, { type: 'moveRow', section: 'keyTimes', id: last.id, delta: 1 })).toBe(sheet)
    valid(down)
  })

  it('moveRow with a longer delta drops the row into that slot in one step', () => {
    const sheet = makeSheet()
    const ids = sheet.doc.crew.map((c) => c.id)
    expect(ids.length).toBeGreaterThan(2)
    const last = ids.length - 1
    const toEnd = reduce(sheet, { type: 'moveRow', section: 'crew', id: ids[0]!, delta: last })
    expect(toEnd.doc.crew.map((c) => c.id)).toEqual([...ids.slice(1), ids[0]!])
    const toStart = reduce(sheet, { type: 'moveRow', section: 'crew', id: ids[last]!, delta: -last })
    expect(toStart.doc.crew.map((c) => c.id)).toEqual([ids[last]!, ...ids.slice(0, last)])
    expect(reduce(sheet, { type: 'moveRow', section: 'crew', id: ids[0]!, delta: ids.length })).toBe(sheet)
    expect(reduce(sheet, { type: 'moveRow', section: 'crew', id: ids[0]!, delta: 0 })).toBe(sheet)
    valid(toEnd)
  })

  it('toggleHidden adds and removes the section', () => {
    const sheet = makeSheet()
    const on = reduce(sheet, { type: 'toggleHidden', section: 'extras' })
    expect(on.doc.hidden).toContain('extras')
    const both = reduce(on, { type: 'toggleHidden', section: 'instructions' })
    expect(both.doc.hidden).toEqual(['extras', 'instructions'])
    const off = reduce(both, { type: 'toggleHidden', section: 'extras' })
    expect(off.doc.hidden).toEqual(['instructions'])
    valid(both)
  })

  it('setContact stores, merges to an empty delete, and ignores non-people', () => {
    const sheet = makeSheet()
    const id = sheet.doc.talent[0]!.id
    const set = reduce(sheet, { type: 'setContact', personId: id, contact: { phone: ' +91 12345 67890 ', email: '' } })
    expect(set.private[id]).toEqual({ phone: '+91 12345 67890' })
    const cleared = reduce(set, { type: 'setContact', personId: id, contact: { phone: '', email: '' } })
    expect(id in cleared.private).toBe(false)
    expect(reduce(sheet, { type: 'setContact', personId: 'ghost', contact: { phone: '123' } })).toBe(sheet)
    expect(reduce(sheet, { type: 'setContact', personId: sheet.doc.locations[0]!.id, contact: { phone: '123' } })).toBe(sheet)
    valid(set)
  })
})

describe('blankRow', () => {
  it('produces a valid row for every section', () => {
    let sheet = makeSheet()
    for (const section of sections) {
      const row = blankRow(section, sheet)
      sheet = reduce(sheet, { type: 'addRow', section, row } as EditAction)
      expect(sheet.doc[section].some((r) => r.id === row.id)).toBe(true)
    }
    valid(sheet)
  })
  it('works without a sheet and copies the department of the previous row', () => {
    for (const section of sections) expect(blankRow(section).id).toMatch(/^[A-Za-z0-9_-]+$/)
    const sheet = makeSheet()
    expect(blankRow('crew', sheet).dept).toBe(sheet.doc.crew.at(-1)!.dept)
    expect(blankRow('scenes').desc).toBe('New scene')
    expect(blankRow('scenes').call).toEqual({ k: 'oc' })
    expect(blankRow('talent').name).toBe('New person')
  })
})

describe('many actions in a row', () => {
  it('keeps the sheet valid after every step', () => {
    let sheet = makeSheet()
    const steps: ((s: Sheet) => EditAction)[] = [
      () => ({ type: 'setDoc', patch: { title: 'Day one', generalCall: { k: 't', m: 1500 } } }),
      (s) => ({ type: 'addRow', section: 'talent', row: blankRow('talent', s) }),
      (s) => ({ type: 'addRow', section: 'scenes', row: blankRow('scenes', s) }),
      (s) => ({ type: 'updateRow', section: 'scenes', id: s.doc.scenes.at(-1)!.id, patch: { castIds: [s.doc.talent.at(-1)!.id], dn: 'N' } }),
      (s) => ({ type: 'setContact', personId: s.doc.talent.at(-1)!.id, contact: { phone: '12345', email: 'x@example.com' } }),
      (s) => ({ type: 'addRow', section: 'extras', row: blankRow('extras', s) }),
      (s) => ({ type: 'updateRow', section: 'extras', id: s.doc.extras.at(-1)!.id, patch: { qty: 4, optional: true } }),
      (s) => ({ type: 'addRow', section: 'instructions', row: blankRow('instructions', s) }),
      (s) => ({ type: 'moveRow', section: 'instructions', id: s.doc.instructions[0]!.id, delta: 1 }),
      () => ({ type: 'toggleHidden', section: 'instructions' }),
      (s) => ({ type: 'removeRow', section: 'talent', id: s.doc.talent.at(-1)!.id }),
      (s) => ({ type: 'removeRow', section: 'locations', id: s.doc.locations[0]!.id }),
      (s) => ({ type: 'removeRow', section: 'crew', id: s.doc.crew[0]!.id }),
      (s) => ({ type: 'removeRow', section: 'keyTimes', id: s.doc.keyTimes[0]!.id }),
      () => ({ type: 'setDoc', patch: { dayNo: 2, dayTotal: 1 } }),
    ]
    for (const step of steps) {
      sheet = reduce(sheet, step(sheet))
      valid(sheet)
    }
  })
})
