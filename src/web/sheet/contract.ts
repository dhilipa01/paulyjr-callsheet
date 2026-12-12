import type { Doc, Private } from '../../core/schema'

/**
 * What every sheet section receives. `contacts` is undefined on a plain view link,
 * so contact actions simply do not render.
 */
export type SectionProps = {
  doc: Doc
  contacts?: Private
  hour12: boolean
}
