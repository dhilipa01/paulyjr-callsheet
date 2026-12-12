import type { Call } from '../../core/call'
import type { Doc, Section, Sheet } from '../../core/schema'

export type ListSection = 'keyTimes' | 'locations' | 'scenes' | 'talent' | 'extras' | 'crew' | 'instructions'

export type Row<S extends ListSection> = Doc[S][number]

type DocPatch = Partial<
  Pick<Doc, 'title' | 'subtitle' | 'issuer' | 'date' | 'dayNo' | 'dayTotal' | 'generalCall' | 'note' | 'weather' | 'draft' | 'attachments'>
>

// Each list action is a union over the sections, so `section: 'talent'` types `row` and `patch` as talent.
// A patch value of undefined removes an optional field.
export type EditAction =
  | { type: 'setDoc'; patch: DocPatch }
  | { [S in ListSection]: { type: 'addRow'; section: S; row: Row<S> } }[ListSection]
  | { [S in ListSection]: { type: 'updateRow'; section: S; id: string; patch: Partial<Omit<Row<S>, 'id'>> } }[ListSection]
  | { type: 'removeRow'; section: ListSection; id: string }
  | { type: 'moveRow'; section: ListSection; id: string; delta: number }
  | { type: 'toggleHidden'; section: Section }
  | { type: 'setContact'; personId: string; contact: { phone?: string; email?: string } }

// The schema's array caps; the + Add buttons use these to stop offering a row that could not be saved.
export const LIST_LIMITS: Record<ListSection, number> = {
  keyTimes: 20,
  locations: 20,
  scenes: 300,
  talent: 200,
  extras: 100,
  crew: 400,
  instructions: 40,
}

type AnyRow = { id: string } & Record<string, unknown>

const rowsOf = (sheet: Sheet, section: ListSection): readonly AnyRow[] => sheet.doc[section] as unknown as AnyRow[]

const withRows = (sheet: Sheet, section: ListSection, rows: readonly AnyRow[]): Sheet => ({
  ...sheet,
  doc: { ...sheet.doc, [section]: rows },
})

const compact = (value: Record<string, unknown>): Record<string, unknown> =>
  Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined))

export function newId(prefix: string): string {
  const clean = prefix.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 20) || 'id'
  let token: string
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    token = globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 12)
  } else {
    token = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
  }
  return `${clean}-${token}`
}

// `sheet` is optional context: a new crew row takes the department of the last one, a new key time starts at the general call.
export function blankRow<S extends ListSection>(section: S, sheet?: Sheet): Row<S>
export function blankRow(section: ListSection, sheet?: Sheet): Row<ListSection> {
  const id = newId(section.slice(0, 4))
  const oc: Call = { k: 'oc' }
  switch (section) {
    case 'keyTimes':
      return { id, label: 'New time', call: sheet?.doc.generalCall ?? { k: 't', m: 480 } }
    case 'locations':
      return { id, name: 'New location' }
    case 'scenes':
      return { id, kind: 'scene', desc: 'New scene', call: oc, castIds: [] }
    case 'talent':
      return { id, name: 'New person', character: '', status: '', pickup: { k: '-' }, call: oc, set: oc }
    case 'extras':
      return { id, qty: 1, character: 'New extra', call: oc, onSet: oc }
    case 'crew':
      return {
        id,
        dept: sheet?.doc.crew.at(-1)?.dept ?? 'Production',
        position: 'New position',
        name: 'New person',
        call: oc,
      }
    case 'instructions':
      return { id, dept: sheet?.doc.instructions.at(-1)?.dept ?? 'General', notes: 'New note' }
  }
}

function setDoc(sheet: Sheet, patch: DocPatch): Sheet {
  const doc = compact({ ...sheet.doc, ...patch }) as Doc
  if (doc.dayNo > doc.dayTotal) {
    if (patch.dayNo !== undefined) doc.dayTotal = doc.dayNo
    else doc.dayNo = doc.dayTotal
  }
  return { ...sheet, doc }
}

function addRow(sheet: Sheet, section: ListSection, row: AnyRow): Sheet {
  const rows = rowsOf(sheet, section)
  if (rows.length >= LIST_LIMITS[section]) return sheet
  // Talent and crew share one id space, because a contact is keyed by person id.
  const people = section === 'talent' || section === 'crew' ? [...sheet.doc.talent, ...sheet.doc.crew] : rows
  if (people.some((r) => r.id === row.id)) return sheet
  return withRows(sheet, section, [...rows, row])
}

function updateRow(sheet: Sheet, section: ListSection, id: string, patch: Record<string, unknown>): Sheet {
  const rows = rowsOf(sheet, section)
  if (!rows.some((r) => r.id === id)) return sheet
  return withRows(
    sheet,
    section,
    rows.map((r) => (r.id === id ? ({ ...compact({ ...r, ...patch }), id: r.id } as AnyRow) : r)),
  )
}

function removeRow(sheet: Sheet, section: ListSection, id: string): Sheet {
  const rows = rowsOf(sheet, section)
  if (!rows.some((r) => r.id === id)) return sheet
  let next = withRows(sheet, section, rows.filter((r) => r.id !== id))

  if (section === 'talent') {
    next = {
      ...next,
      doc: {
        ...next.doc,
        scenes: next.doc.scenes.map((s) =>
          s.castIds.includes(id) ? { ...s, castIds: s.castIds.filter((c) => c !== id) } : s,
        ),
      },
    }
  }
  if (section === 'locations') {
    next = {
      ...next,
      doc: {
        ...next.doc,
        scenes: next.doc.scenes.map((s) => {
          if (s.locationId !== id) return s
          const rest = { ...s }
          delete rest.locationId
          return rest
        }),
      },
    }
  }
  if ((section === 'talent' || section === 'crew') && id in next.private) {
    const rest = { ...next.private }
    delete rest[id]
    next = { ...next, private: rest }
  }
  return next
}

// A delta of 1 or -1 swaps neighbours (the buttons); a larger one is a drag to another slot.
function moveRow(sheet: Sheet, section: ListSection, id: string, delta: number): Sheet {
  const rows = rowsOf(sheet, section)
  const from = rows.findIndex((r) => r.id === id)
  if (from < 0 || !Number.isInteger(delta) || delta === 0) return sheet
  const to = from + delta
  if (to < 0 || to >= rows.length) return sheet
  const copy = [...rows]
  const [moved] = copy.splice(from, 1)
  copy.splice(to, 0, moved as AnyRow)
  return withRows(sheet, section, copy)
}

function setContact(sheet: Sheet, personId: string, contact: { phone?: string; email?: string }): Sheet {
  const isPerson = [...sheet.doc.talent, ...sheet.doc.crew].some((p) => p.id === personId)
  if (!isPerson) return sheet
  const phone = contact.phone?.trim()
  const email = contact.email?.trim()
  const entry = { ...(phone ? { phone } : {}), ...(email ? { email } : {}) }
  const next = { ...sheet.private }
  if (Object.keys(entry).length === 0) delete next[personId]
  else next[personId] = entry
  return { ...sheet, private: next }
}

export function reduce(sheet: Sheet, action: EditAction): Sheet {
  switch (action.type) {
    case 'setDoc':
      return setDoc(sheet, action.patch)
    case 'addRow':
      return addRow(sheet, action.section, action.row as AnyRow)
    case 'updateRow':
      return updateRow(sheet, action.section, action.id, action.patch as Record<string, unknown>)
    case 'removeRow':
      return removeRow(sheet, action.section, action.id)
    case 'moveRow':
      return moveRow(sheet, action.section, action.id, action.delta)
    case 'toggleHidden': {
      const hidden = sheet.doc.hidden.includes(action.section)
        ? sheet.doc.hidden.filter((s) => s !== action.section)
        : [...sheet.doc.hidden, action.section]
      return { ...sheet, doc: { ...sheet.doc, hidden } }
    }
    case 'setContact':
      return setContact(sheet, action.personId, action.contact)
  }
}
