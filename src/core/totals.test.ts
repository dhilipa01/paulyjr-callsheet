import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { sheetSchema } from './schema.js'
import { countOf, crewByDepartment, totalExtras } from './totals.js'

const sampleSheet = sheetSchema.parse(
  (JSON.parse(readFileSync(new URL('../../examples/seed.json', import.meta.url), 'utf8')) as { sheet: unknown }).sheet,
)

describe('totals', () => {
  it('sums extras quantities', () => {
    expect(totalExtras(sampleSheet.doc)).toBe(2)
    expect(totalExtras({ extras: [] })).toBe(0)
  })

  it('counts rows per section, scenes only of kind scene', () => {
    expect(countOf(sampleSheet.doc, 'instructions')).toBe(3)
    expect(countOf(sampleSheet.doc, 'extras')).toBe(1)
    expect(countOf(sampleSheet.doc, 'talent')).toBe(sampleSheet.doc.talent.length)
    expect(countOf(sampleSheet.doc, 'crew')).toBe(sampleSheet.doc.crew.length)
    const mixed = structuredClone(sampleSheet.doc)
    mixed.scenes.push({ id: 'n1', kind: 'note', desc: 'Lunch', call: { k: 't', m: 700 }, castIds: [] })
    expect(countOf(mixed, 'scenes')).toBe(sampleSheet.doc.scenes.filter((s) => s.kind === 'scene').length)
  })

  it('groups crew by department in order of first appearance', () => {
    const groups = crewByDepartment(sampleSheet.doc)
    const depts = groups.map((g) => g.dept)
    expect(new Set(depts).size).toBe(depts.length)
    expect(depts).toEqual([...new Set(sampleSheet.doc.crew.map((c) => c.dept))])
    expect(groups.flatMap((g) => g.people).length).toBe(sampleSheet.doc.crew.length)
  })
})
