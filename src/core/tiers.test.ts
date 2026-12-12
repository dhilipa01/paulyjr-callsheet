import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { sheetSchema, type Sheet } from './schema.js'
import { projectSheet } from './tiers.js'

const seedRaw = JSON.parse(readFileSync(new URL('../../examples/seed.json', import.meta.url), 'utf8')) as {
  sheet: unknown
}
const seed: Sheet = sheetSchema.parse(seedRaw.sheet)

const hiddenVariant = (): Sheet => {
  const copy = structuredClone(seed)
  copy.doc.hidden = ['extras', 'crew']
  return copy
}

describe('projectSheet', () => {
  it('fails closed on an unknown tier', () => {
    expect(() => projectSheet(seed, 'admin' as never)).toThrow('Unknown tier')
  })

  it('view has no private key and leaks no contact details', () => {
    const view = projectSheet(seed, 'view')
    expect('private' in view).toBe(false)
    const json = JSON.stringify(view)
    for (const contact of Object.values(seed.private)) {
      if (contact.phone) expect(json).not.toContain(contact.phone)
      if (contact.email) expect(json).not.toContain(contact.email)
    }
  })

  it('priv includes private', () => {
    const priv = projectSheet(seed, 'priv')
    expect(priv.tier).toBe('priv')
    expect('private' in priv && priv.private).toEqual(seed.private)
  })

  it('edit returns everything unchanged', () => {
    const edit = projectSheet(hiddenVariant(), 'edit')
    expect(edit.tier).toBe('edit')
    expect(edit.doc).toEqual(hiddenVariant().doc)
    expect('private' in edit && edit.private).toEqual(seed.private)
  })

  it('empties hidden sections for view but keeps hero crew and the hidden list', () => {
    const view = projectSheet(hiddenVariant(), 'view')
    expect(view.doc.extras).toEqual([])
    expect(view.doc.crew.length).toBeGreaterThan(0)
    expect(view.doc.crew.every((c) => c.hero === true)).toBe(true)
    expect(view.doc.crew.map((c) => c.id)).toEqual(['c-prod1', 'c-ad1'])
    expect(view.doc.hidden).toEqual(['extras', 'crew'])
    expect(view.doc.talent.length).toBe(2)
  })

  it('empties hidden sections for priv and trims private to people still present', () => {
    const priv = projectSheet(hiddenVariant(), 'priv')
    expect(priv.doc.extras).toEqual([])
    expect(priv.doc.crew.map((c) => c.id)).toEqual(['c-prod1', 'c-ad1'])
    if (!('private' in priv)) throw new Error('priv must carry private')
    expect(Object.keys(priv.private).sort()).toEqual(['c-ad1', 'c-prod1', 't-ashley', 't-justin'])
  })

  it('empties schedule and talent when hidden', () => {
    const sheet = structuredClone(seed)
    sheet.doc.hidden = ['schedule', 'talent']
    const priv = projectSheet(sheet, 'priv')
    expect(priv.doc.scenes).toEqual([])
    expect(priv.doc.talent).toEqual([])
    if (!('private' in priv)) throw new Error('priv must carry private')
    expect(priv.private['t-justin']).toBeUndefined()
    expect(priv.private['c-dir']).toBeDefined()
  })

  it('empties hidden instructions for view and priv but not edit', () => {
    const sheet = structuredClone(seed)
    sheet.doc.hidden = ['instructions']
    expect(seed.doc.instructions.length).toBeGreaterThan(0)
    expect(projectSheet(sheet, 'view').doc.instructions).toEqual([])
    expect(projectSheet(sheet, 'priv').doc.instructions).toEqual([])
    expect(projectSheet(sheet, 'edit').doc.instructions).toEqual(seed.doc.instructions)
  })

  it('does not mutate its input', () => {
    const input = hiddenVariant()
    const before = structuredClone(input)
    for (const tier of ['view', 'priv', 'edit'] as const) {
      const out = projectSheet(input, tier)
      out.doc.title = 'changed'
      out.doc.crew.length = 0
      expect(input).toEqual(before)
    }
  })
})

describe('attachments by tier', () => {
  const withFiles = (): Sheet => {
    const copy = structuredClone(seed)
    copy.doc.attachments = [
      { id: 'f-map', name: 'map.pdf', type: 'application/pdf', size: 100 },
      { id: 'f-contract', name: 'deal.pdf', type: 'application/pdf', size: 200, priv: true },
    ]
    return copy
  }

  it('hides private files from view, including their names', () => {
    const view = projectSheet(withFiles(), 'view')
    expect(view.doc.attachments?.map((f) => f.id)).toEqual(['f-map'])
    expect(JSON.stringify(view)).not.toContain('deal.pdf')
  })

  it('drops the list when nothing is left for view', () => {
    const copy = withFiles()
    copy.doc.attachments = copy.doc.attachments?.filter((f) => f.priv)
    expect('attachments' in projectSheet(copy, 'view').doc).toBe(false)
  })

  it('shows every file to priv and edit', () => {
    expect(projectSheet(withFiles(), 'priv').doc.attachments).toHaveLength(2)
    expect(projectSheet(withFiles(), 'edit').doc.attachments).toHaveLength(2)
  })

  it('rejects duplicate ids and more than eight files in the schema', () => {
    const dup = withFiles()
    dup.doc.attachments = [dup.doc.attachments![0]!, dup.doc.attachments![0]!]
    expect(sheetSchema.safeParse(dup).success).toBe(false)
    const many = withFiles()
    many.doc.attachments = Array.from({ length: 9 }, (_, i) => ({ id: `f${i}`, name: 'a.pdf', type: 'application/pdf' as const, size: 1 }))
    expect(sheetSchema.safeParse(many).success).toBe(false)
  })
})
