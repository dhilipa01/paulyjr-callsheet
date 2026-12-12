import type { Doc, Private, Sheet } from './schema.js'

export type Tier = 'view' | 'priv' | 'edit'

export type Projection =
  | { tier: 'view'; doc: Doc }
  | { tier: 'priv'; doc: Doc; private: Private }
  | { tier: 'edit'; doc: Doc; private: Private }

function redact(doc: Doc, tier: 'view' | 'priv'): Doc {
  const out = structuredClone(doc)
  if (out.attachments) {
    // Files marked private never reach a view link, not even their names.
    const shown = tier === 'priv' ? out.attachments : out.attachments.filter((f) => f.priv !== true)
    if (shown.length > 0) out.attachments = shown
    else delete out.attachments
  }
  if (out.hidden.includes('schedule')) out.scenes = []
  if (out.hidden.includes('talent')) out.talent = []
  if (out.hidden.includes('extras')) out.extras = []
  if (out.hidden.includes('instructions')) out.instructions = []
  // Hero crew stay: they appear in the sheet header.
  if (out.hidden.includes('crew')) out.crew = out.crew.filter((c) => c.hero === true)
  return out
}

export function projectSheet(sheet: Sheet, tier: Tier): Projection {
  if (tier === 'edit') {
    const copy = structuredClone(sheet)
    return { tier: 'edit', doc: copy.doc, private: copy.private }
  }
  const doc = redact(sheet.doc, tier === 'view' ? 'view' : 'priv')
  if (tier === 'view') return { tier: 'view', doc }
  // Fail closed: the tier comes from the database, so anything else is a bug, never a default.
  if (tier !== 'priv') throw new Error('Unknown tier')

  const present = new Set([...doc.talent, ...doc.crew].map((p) => p.id))
  const priv: Private = {}
  for (const [id, contact] of Object.entries(sheet.private)) {
    if (present.has(id)) priv[id] = { ...contact }
  }
  return { tier: 'priv', doc, private: priv }
}
