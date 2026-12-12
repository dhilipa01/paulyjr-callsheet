import { projectSheet } from '../../core/tiers'
import { formatCall } from '../../core/time'
import type { Sheet } from '../../core/schema'
import { Crew } from './Crew'
import { DayTimeline } from './DayTimeline'
import { Extras } from './Extras'
import { HeroBadge } from './HeroBadge'
import { KeyTimes } from './KeyTimes'
import { Location } from './Location'
import { Schedule } from './Schedule'
import { Talent } from './Talent'
import { Watermark } from './Watermark'
import { Weather } from './Weather'
import { sheetTitle, longDate } from './titles'
import { useDocumentTitle } from './useDocumentTitle'
import { telHref } from './links'
import './Facts.css'
import './Hero.css'
import './SheetPage.css'
import './Watermark.css'

export type PageOptions = {
  tier: 'view' | 'priv'
  hour12: boolean
}

type Props = { sheet: Sheet; options: PageOptions }

export function SheetPage({ sheet, options }: Props) {
  // The tier decides what reaches the screens. A view link receives no contacts at all.
  const projection = projectSheet(sheet, options.tier)
  const { doc } = projection
  const contacts = 'private' in projection ? projection.private : undefined
  const { hour12 } = options

  useDocumentTitle(sheetTitle(doc))

  const heroContacts = doc.crew.filter((person) => person.hero === true)

  return (
    <div className="sheet">
      <Watermark brand={doc.issuer} draft={doc.draft} />

      <header className="hero">
        <p className="hero__issuer">{doc.issuer}</p>

        <div className="hero__title">
          <HeroBadge title={doc.title} />
          <h1>{doc.title}</h1>
          {doc.subtitle ? <p className="muted">{doc.subtitle}</p> : null}
        </div>

        <div className="hero__call">
          <p className="hero__call-label">General call</p>
          <p className="hero__call-time time">{formatCall(doc.generalCall, { hour12 })}</p>
        </div>

        <div className="hero__timeline">
          <DayTimeline doc={doc} hour12={hour12} />
        </div>

        {doc.note ? <p className="hero__note">{doc.note}</p> : null}

        <div className="hero__day">
          <p className="hero__date">{longDate(doc.date)}</p>
          <p className="muted">
            Day {doc.dayNo} of {doc.dayTotal}
          </p>
        </div>

        <div className="hero__weather">
          <Weather doc={doc} />
        </div>

        {heroContacts.length > 0 ? (
          <ul className="hero__contacts" aria-label="Key contacts">
            {heroContacts.map((person) => {
              const phone = contacts?.[person.id]?.phone
              const href = phone ? telHref(phone) : null
              return (
                <li key={person.id}>
                  <span className="muted">{person.position}</span>
                  <span>{person.name}</span>
                  {href && phone ? (
                    <a className="num" href={href}>
                      {phone}
                    </a>
                  ) : null}
                </li>
              )
            })}
          </ul>
        ) : null}
      </header>

      <main>
        <KeyTimes doc={doc} hour12={hour12} />
        <Location doc={doc} hour12={hour12} />
        <Schedule doc={doc} hour12={hour12} />
        <Talent doc={doc} contacts={contacts} hour12={hour12} />
        <Extras doc={doc} hour12={hour12} />
        <Crew doc={doc} contacts={contacts} hour12={hour12} />
      </main>

      <footer className="sheet__footer muted">
        {doc.mock ? <p>Mock data. Not an official call sheet.</p> : null}
        <p>Issued by {doc.issuer}.</p>
      </footer>
    </div>
  )
}
