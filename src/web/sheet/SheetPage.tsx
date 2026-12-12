import type { ReactNode } from 'react'
import { projectSheet } from '../../core/tiers'
import type { Sheet } from '../../core/schema'
import { useEditor } from '../editor'
import { Attachments } from './Attachments'
import { Crew } from './Crew'
import { Extras } from './Extras'
import { Hero } from './Hero'
import { Instructions } from './Instructions'
import { Location } from './Location'
import { Schedule } from './Schedule'
import { Talent } from './Talent'
import { Watermark } from './Watermark'
import { sheetTitle } from './titles'
import { useDocumentTitle } from './useDocumentTitle'
import './Facts.css'
import './Hero.css'
import './SheetPage.css'
import './Watermark.css'

export type PageOptions = {
  tier: 'view' | 'priv'
  hour12: boolean
}

type Props = { sheet: Sheet; options: PageOptions; toolbar?: ReactNode }

export function SheetPage({ sheet: given, options, toolbar }: Props) {
  // Editing shows the live draft with everything in it; otherwise the tier decides what reaches the screen.
  const ed = useEditor()
  const projection = projectSheet(ed?.sheet ?? given, ed ? 'edit' : options.tier)
  const { doc } = projection
  const contacts = 'private' in projection ? projection.private : undefined
  const { hour12 } = options
  const section = { doc, contacts, hour12 }

  useDocumentTitle(sheetTitle(doc))

  return (
    <div className="sheet">
      {toolbar}
      <Watermark brand={doc.issuer} draft={doc.draft} />

      <Hero {...section} />

      <main>
        <Location {...section} />
        <Schedule {...section} />
        <Talent {...section} />
        <Extras {...section} />
        <Crew {...section} />
        <Instructions {...section} />
        <Attachments doc={doc} />
      </main>

      <footer className="sheet__footer muted">
        {doc.mock ? <p>Mock data. Not an official call sheet.</p> : null}
        <p>Issued by {doc.issuer}.</p>
      </footer>
    </div>
  )
}
