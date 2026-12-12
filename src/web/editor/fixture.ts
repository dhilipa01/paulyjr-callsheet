import seed from '../../../examples/seed.json'
import { parseSheet, type Sheet } from '../../core/schema'

// A valid sheet for the editor tests. It tolerates a seed written before `instructions` existed.
export function makeSheet(): Sheet {
  const raw = structuredClone(seed.sheet) as { doc: Record<string, unknown> }
  raw.doc.instructions ??= []
  const result = parseSheet(raw)
  if (!result.ok) throw new Error(`Seed sheet is invalid: ${JSON.stringify(result.issues)}`)
  return result.data
}
