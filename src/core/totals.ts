import type { Doc } from './schema.js'

export function totalExtras(doc: Pick<Doc, 'extras'>): number {
  return doc.extras.reduce((sum, row) => sum + row.qty, 0)
}

export function countOf(
  doc: Doc,
  section: 'talent' | 'extras' | 'crew' | 'scenes' | 'instructions',
): number {
  if (section === 'scenes') return doc.scenes.filter((s) => s.kind === 'scene').length
  return doc[section].length
}

export function crewByDepartment(doc: Pick<Doc, 'crew'>): { dept: string; people: Doc['crew'] }[] {
  const groups = new Map<string, Doc['crew']>()
  for (const person of doc.crew) {
    const list = groups.get(person.dept)
    if (list) list.push(person)
    else groups.set(person.dept, [person])
  }
  return [...groups].map(([dept, people]) => ({ dept, people }))
}
