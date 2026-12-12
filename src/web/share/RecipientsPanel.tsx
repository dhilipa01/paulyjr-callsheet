import { useId, useMemo, useState } from 'react'
import type { Sheet } from '../../core/schema'
import { formatCall } from '../../core/time'
import { longDate } from '../sheet/titles'
import { cleanPhone } from '../sheet/links'
import { copyText, userAgent as readUserAgent } from './copy'
import { filterRecipients, listRecipients } from './logic'
import { emailHref, messageText, smsToHref } from './messages'

export type RecipientsProps = {
  sheet: Sheet
  /** The privileged link made in this session, or null when none exists yet. */
  privUrl: string | null
  creating: boolean
  error: string | null
  onCreatePriv: () => void
  initialSelected?: string[]
  userAgent?: string
}

export function RecipientsPanel({ sheet, privUrl, creating, error, onCreatePriv, initialSelected = [], userAgent }: RecipientsProps) {
  const searchId = useId()
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<Set<string>>(() => new Set(initialSelected))
  const [notice, setNotice] = useState('')
  const all = useMemo(() => listRecipients(sheet), [sheet])
  const groups = filterRecipients(all, query)
  const everyone = all.flatMap((g) => g.people)
  const chosen = everyone.filter((p) => selected.has(p.id))
  const withEmail = chosen.filter((p) => p.email)
  const withPhone = chosen.filter((p) => p.phone && cleanPhone(p.phone))
  const visibleIds = groups.flatMap((g) => g.people.map((p) => p.id))
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selected.has(id))

  const ua = userAgent ?? readUserAgent()
  const text = privUrl
    ? messageText({
        title: sheet.doc.title,
        dateLong: longDate(sheet.doc.date),
        generalCallText: formatCall(sheet.doc.generalCall, { hour12: true }),
        url: privUrl,
        kind: 'priv',
      })
    : ''
  const subject = `Call sheet: ${sheet.doc.title}, ${longDate(sheet.doc.date)}`
  const mail = privUrl && withEmail.length > 0 ? emailHref({ bcc: withEmail.map((p) => p.email ?? ''), subject, body: text }) : null
  const sms = privUrl && withPhone.length > 0 ? smsToHref(withPhone.map((p) => p.phone ?? ''), text, ua) : null
  const tooMany = (privUrl !== null && withEmail.length > 0 && mail === null) || (privUrl !== null && withPhone.length > 0 && sms === null)

  const toggle = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev)
      for (const id of visibleIds) if (allVisibleSelected) next.delete(id); else next.add(id)
      return next
    })

  return (
    <section className="sh-section" aria-labelledby={`${searchId}-h`}>
      <h3 id={`${searchId}-h`} className="sh-h">
        Select call sheet recipients
      </h3>
      <div className="sh-search">
        <label htmlFor={searchId} className="sr-only">
          Search by name, position or department
        </label>
        <input
          id={searchId}
          type="search"
          className="sh-input"
          placeholder="Search name, position or department"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button type="button" className="ed-btn" onClick={toggleAll} disabled={visibleIds.length === 0}>
          {allVisibleSelected ? 'Clear all' : 'Select all'}
        </button>
      </div>
      <p className="sh-count" aria-live="polite">
        {everyone.length} {everyone.length === 1 ? 'contact' : 'contacts'}, {chosen.length} selected
      </p>

      {groups.length === 0 ? <p className="muted">Nobody matches that search.</p> : null}
      {groups.map((group) => (
        <div key={group.dept} className="sh-group">
          <h4 className="sh-group__title">{group.dept}</h4>
          <ul className="sh-people">
            {group.people.map((p) => (
              <li key={p.id}>
                <label className="ed-check sh-person">
                  <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} />
                  <span className="sh-person__text">
                    <span className="sh-person__name">{p.name}</span>
                    <span className="muted"> {p.position}</span>
                  </span>
                  <span className="sh-badges">
                    <span className={p.email ? 'chip' : 'chip chip--oc'}>{p.email ? 'email' : 'no email'}</span>
                    <span className={p.phone ? 'chip' : 'chip chip--oc'}>{p.phone ? 'phone' : 'no phone'}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}

      {privUrl === null ? (
        <div className="sh-box">
          <p>
            Sending to people uses a privileged link, which shows phone numbers and emails. No privileged link was made in this session, so
            this will create one.
          </p>
          <button type="button" className="ed-btn ed-btn--primary" onClick={onCreatePriv} disabled={creating || chosen.length === 0}>
            {creating ? 'Creating...' : 'Create privileged link'}
          </button>
          {chosen.length === 0 ? <p className="muted">Select at least one person first.</p> : null}
        </div>
      ) : (
        <div className="sh-box">
          <div className="sh-actions">
            {mail ? (
              <a className="ed-btn ed-btn--primary sh-linkbtn" href={mail} onClick={() => setNotice('Opened your email app.')}>
                Email selected
              </a>
            ) : (
              <button type="button" className="ed-btn" disabled>
                Email selected
              </button>
            )}
            {sms ? (
              <a className="ed-btn ed-btn--primary sh-linkbtn" href={sms} onClick={() => setNotice('Opened your messages app.')}>
                Text selected
              </a>
            ) : (
              <button type="button" className="ed-btn" disabled>
                Text selected
              </button>
            )}
          </div>
          <p className="muted">
            {chosen.length - withEmail.length > 0 ? `${chosen.length - withEmail.length} skipped for email (no email). ` : ''}
            {chosen.length - withPhone.length > 0 ? `${chosen.length - withPhone.length} skipped for text (no phone). ` : ''}
            Emails are sent as blind copies. Texting several people at once does not work on every phone.
          </p>
          {tooMany ? (
            <div role="alert" className="sh-error">
              <p>Too many recipients to send in one go: copy the link and message instead.</p>
              <button
                type="button"
                className="ed-btn"
                onClick={() => void copyText(text).then((ok) => setNotice(ok ? 'Message copied.' : 'Copying is not available here.'))}
              >
                Copy message
              </button>
            </div>
          ) : null}
        </div>
      )}
      {error ? (
        <p role="alert" className="sh-error">
          {error}
        </p>
      ) : null}
      <p role="status" className="sh-notice">
        {notice}
      </p>
    </section>
  )
}
