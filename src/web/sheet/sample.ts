import seed from '../../../examples/seed.json'
import { parseSheet, type Sheet } from '../../core/schema'

// Until the link API exists (stage 6), the screens read the sample sheet. It is checked on load
// so that a change to the schema cannot leave the sample silently wrong.
const result = parseSheet(seed.sheet)
if (!result.ok) throw new Error('The sample sheet no longer matches the schema')

export const sampleSheet: Sheet = result.data
