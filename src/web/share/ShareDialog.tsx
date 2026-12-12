import '../editor/Editor.css'
import './Share.css'
import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { parseSheet, type Sheet, type SheetIssue } from '../../core/schema'
import { formatCall } from '../../core/time'
import { ChevronIcon } from '../editor/icons'
import { useModal } from '../editor/useModal'
import { longDate } from '../sheet/titles'
import { ApiError, createApi, type Api, type TokenMeta } from './api'
import { copyText, userAgent } from './copy'
import { describeExpiry, EXPIRY_OPTIONS, expiryHours, sameSheet, TIER_NAMES, tokenStatus } from './logic'
import { emailHref, messageText, sheetUrl, smsShareHref, whatsappHref, type LinkKind } from './messages'
import { clearPublished, loadPublished, savePublished, type Published } from './published'
import { RecipientsPanel } from './RecipientsPanel'

const defaultApi = createApi()

export function describeError(error: unknown, action: 'publish' | 'save' | 'link' | 'load' | 'revoke'): string {
  const kind = error instanceof ApiError ? error.kind : 'unavailable'
  switch (kind) {
    case 'rate_limited':
      return 'Too many requests just now. Wait a few minutes and try again.'
    case 'too_large':
      return 'This sheet is too large to share. Remove some rows and try again.'
    case 'invalid':
      return 'The sheet has problems that must be fixed first.'
    case 'conflict':
      return 'The shared copy changed somewhere else.'
    case 'not_found':
      return action === 'publish' ? 'Something went wrong. Try again.' : 'The shared copy could not be found with this device\'s edit link.'
    case 'network':
      return 'Could not reach the service. Check your connection and try again.'
    case 'unavailable':
      return action === 'publish' ? 'Sharing is not available right now. Try again later.' : 'The service is not available right now. Try again later.'
  }
}

type Props = { sheet: Sheet; onClose: () => void; api?: Api }

export function ShareDialog({ sheet, onClose, api = defaultApi }: Props) {
  const titleId = useId()
  const modal = useModal(onClose)
  const [published, setPublished] = useState<Published | null>(() => loadPublished())
  const [remote, setRemote] = useState<Sheet | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [conflict, setConflict] = useState(false)
  const [tokens, setTokens] = useState<TokenMeta[] | null>(null)
  const [tokensError, setTokensError] = useState<string | null>(null)
  const [privUrl, setPrivUrl] = useState<string | null>(null)
  const [tab, setTab] = useState<'links' | 'people'>('links')
  const parsed = parseSheet(sheet)
  const issues: SheetIssue[] = parsed.ok ? [] : parsed.issues

  const refreshTokens = useCallback(
    async (p: Published) => {
      try {
        setTokens(await api.listTokens(p.id, p.editToken))
        setTokensError(null)
      } catch (e) {
        setTokensError(describeError(e, 'load'))
      }
    },
    [api],
  )

  // When the dialog opens on a device that already published, learn what the shared copy holds.
  useEffect(() => {
    if (!published) return
    let live = true
    api
      .fetchSheet(published.id, published.editToken)
      .then((r) => {
        if (!live || r.status !== 'ok') return
        const next = parseSheet({ doc: r.doc, private: r.private ?? {} })
        if (next.ok) setRemote(next.data)
        if (r.rev !== published.rev) setPublished((p) => (p ? { ...p, rev: r.rev } : p))
      })
      .catch((e: unknown) => live && setError(describeError(e, 'load')))
    void refreshTokens(published)
    return () => {
      live = false
    }
    // Runs once per published copy, not on every edit.
  }, [published?.id])

  async function run(work: () => Promise<void>, action: 'publish' | 'save' = 'save') {
    setBusy(true)
    setError(null)
    try {
      await work()
    } catch (e) {
      if (e instanceof ApiError && e.kind === 'conflict') setConflict(true)
      setError(describeError(e, action))
    } finally {
      setBusy(false)
    }
  }

  const publish = () =>
    run(async () => {
      if (!parsed.ok) return
      const made = await api.publishSheet(parsed.data)
      const record = { id: made.id, editToken: made.token, rev: made.rev }
      savePublished(record)
      setPublished(record)
      setRemote(parsed.data)
      setTokens([])
    }, 'publish')

  const update = () =>
    run(async () => {
      if (!published || !parsed.ok) return
      const out = await api.saveSheet(published.id, published.editToken, parsed.data, published.rev)
      const next = { ...published, rev: out.rev }
      savePublished(next)
      setPublished(next)
      setRemote(parsed.data)
      setConflict(false)
    })

  const replace = () =>
    run(async () => {
      if (!published || !parsed.ok) return
      const current = await api.fetchSheet(published.id, published.editToken)
      if (current.status !== 'ok') return
      const out = await api.saveSheet(published.id, published.editToken, parsed.data, current.rev)
      const next = { ...published, rev: out.rev }
      savePublished(next)
      setPublished(next)
      setRemote(parsed.data)
      setConflict(false)
    })

  // Returns the new link, or null with the error shown.
  async function createLink(kind: LinkKind, options: { uses?: number; expiresInHours?: number; label?: string }): Promise<string | null> {
    if (!published) return null
    setError(null)
    try {
      const minted = await api.mintToken(published.id, published.editToken, { tier: kind, ...options })
      const url = sheetUrl(window.location.origin, published.id, minted.token)
      void refreshTokens(published)
      if (!url) throw new ApiError('unavailable')
      return url
    } catch (e) {
      setError(describeError(e, 'link'))
      return null
    }
  }

  const [creatingPriv, setCreatingPriv] = useState(false)
  async function createPrivForPeople() {
    setCreatingPriv(true)
    const url = await createLink('priv', { label: 'Sent to selected people' })
    if (url) setPrivUrl(url)
    setCreatingPriv(false)
  }

  const differs = remote !== null && parsed.ok && !sameSheet(remote, parsed.data)

  return (
    <dialog {...modal} className="ed-dialog sh-dialog no-print" aria-labelledby={titleId}>
      <div className="ed-dialog__body">
        <div className="ed-editsheet__head">
          <h2 id={titleId} className="ed-dialog__title">
            Share this call sheet
          </h2>
          <button type="button" className="ed-btn" onClick={() => modal.ref.current?.close()}>
            Close
          </button>
        </div>

        {!published ? (
          <PublishPanel issues={issues} busy={busy} error={error} onPublish={() => void publish()} />
        ) : (
          <>
            <div className="sh-status">
              <p>
                <strong>Published.</strong> Revision {published.rev}.
              </p>
              {conflict ? (
                <div role="alert" className="sh-error">
                  <p>The shared copy changed somewhere else, so it was not overwritten.</p>
                  <button type="button" className="ed-btn" disabled={busy || !parsed.ok} onClick={() => void replace()}>
                    Replace the shared copy with this one
                  </button>
                </div>
              ) : differs ? (
                <div className="sh-box">
                  <p>This device has changes the shared copy does not have yet.</p>
                  <button type="button" className="ed-btn ed-btn--primary" disabled={busy || !parsed.ok} onClick={() => void update()}>
                    Update the shared copy
                  </button>
                </div>
              ) : remote ? (
                <p className="muted">The shared copy matches this sheet.</p>
              ) : null}
              {error && !conflict ? (
                <p role="alert" className="sh-error">
                  {error}
                </p>
              ) : null}
              {!parsed.ok ? <Problems issues={issues} /> : null}
            </div>

            <div className="sh-tabs" role="group" aria-label="Sharing sections">
              <button type="button" className="ed-btn" aria-pressed={tab === 'links'} onClick={() => setTab('links')}>
                Links
              </button>
              <button type="button" className="ed-btn" aria-pressed={tab === 'people'} onClick={() => setTab('people')}>
                Send to people
              </button>
            </div>

            {tab === 'links' ? (
              <>
                <LinkRow kind="view" published={published} sheet={sheet} onCreate={createLink} />
                <LinkRow kind="priv" published={published} sheet={sheet} onCreate={createLink} />
                <LinkRow kind="edit" published={published} sheet={sheet} onCreate={createLink} />
                <TokenList
                  tokens={tokens}
                  error={tokensError}
                  onRevoke={async (id) => {
                    try {
                      await api.revokeToken(published.id, published.editToken, id)
                    } catch (e) {
                      setTokensError(describeError(e, 'revoke'))
                    }
                    await refreshTokens(published)
                  }}
                />
                <button
                  type="button"
                  className="ed-btn sh-forget"
                  onClick={() => {
                    clearPublished()
                    setPublished(null)
                    setRemote(null)
                    setTokens(null)
                    setPrivUrl(null)
                  }}
                >
                  Forget this shared copy on this device
                </button>
              </>
            ) : (
              <RecipientsPanel
                sheet={sheet}
                privUrl={privUrl}
                creating={creatingPriv}
                error={error}
                onCreatePriv={() => void createPrivForPeople()}
              />
            )}
          </>
        )}
      </div>
    </dialog>
  )
}

function Problems({ issues }: { issues: SheetIssue[] }) {
  return (
    <div role="alert" className="sh-error">
      <p>This sheet has problems that must be fixed before it can be shared:</p>
      <ul className="sh-issues">
        {issues.slice(0, 8).map((issue, i) => (
          <li key={i}>
            <code>{issue.path || 'sheet'}</code>: {issue.message}
          </li>
        ))}
      </ul>
      {issues.length > 8 ? <p>And {issues.length - 8} more.</p> : null}
    </div>
  )
}

export function PublishPanel({ issues, busy, error, onPublish }: { issues: SheetIssue[]; busy: boolean; error: string | null; onPublish: () => void }) {
  return (
    <section className="sh-section">
      <p>Publishing makes a private copy that only people with a link can open. Nobody needs an account.</p>
      {issues.length > 0 ? <Problems issues={issues} /> : null}
      {error ? (
        <p role="alert" className="sh-error">
          {error}
        </p>
      ) : null}
      <button type="button" className="ed-btn ed-btn--primary" disabled={busy || issues.length > 0} onClick={onPublish}>
        {busy ? 'Publishing...' : 'Publish and create links'}
      </button>
    </section>
  )
}

const LINK_TEXT: Record<LinkKind, { title: string; help: string }> = {
  view: { title: 'View link', help: 'Anyone with it can read the sheet, without phone numbers or emails.' },
  priv: { title: 'Privileged link', help: 'Also shows phone numbers and emails.' },
  edit: { title: 'Edit link', help: 'Can change the sheet. Keep it to yourself or give it to a colleague you trust.' },
}

type LinkRowProps = {
  kind: LinkKind
  published: Published
  sheet: Sheet
  onCreate: (kind: LinkKind, options: { uses?: number; expiresInHours?: number }) => Promise<string | null>
}

function LinkRow({ kind, sheet, onCreate }: LinkRowProps) {
  const id = useId()
  const [oneTime, setOneTime] = useState(false)
  const [expiry, setExpiry] = useState('never')
  const [working, setWorking] = useState(false)
  // The raw token lives only in this state: it is never written to storage.
  const [url, setUrl] = useState<string | null>(null)
  const hasOptions = kind !== 'edit'

  async function create() {
    setWorking(true)
    const options: { uses?: number; expiresInHours?: number } = {}
    if (hasOptions && oneTime) options.uses = 1
    const hours = hasOptions ? expiryHours(expiry) : undefined
    if (hours) options.expiresInHours = hours
    setUrl(await onCreate(kind, options))
    setWorking(false)
  }

  return (
    <section className="sh-section" aria-labelledby={`${id}-t`}>
      <h3 id={`${id}-t`} className="sh-h">
        {LINK_TEXT[kind].title}
      </h3>
      <p className="muted">{LINK_TEXT[kind].help}</p>
      {hasOptions ? (
        <div className="sh-options">
          <label className="ed-check">
            <input type="checkbox" checked={oneTime} onChange={(e) => setOneTime(e.target.checked)} />
            One-time link
          </label>
          <label className="sh-select">
            <span>Expires</span>
            <span className="sh-select__box">
              <select value={expiry} onChange={(e) => setExpiry(e.target.value)} className="sh-input">
                {EXPIRY_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <ChevronIcon />
            </span>
          </label>
        </div>
      ) : null}
      <button type="button" className="ed-btn" disabled={working} onClick={() => void create()}>
        {working ? 'Creating...' : 'Create link'}
      </button>
      {url ? <CreatedLink url={url} kind={kind} sheet={sheet} /> : null}
    </section>
  )
}

export function CreatedLink({ url, kind, sheet, userAgent: ua }: { url: string; kind: LinkKind; sheet: Sheet; userAgent?: string }) {
  const fieldId = useId()
  const field = useRef<HTMLInputElement>(null)
  const [notice, setNotice] = useState('')
  const text = messageText({
    title: sheet.doc.title,
    dateLong: longDate(sheet.doc.date),
    generalCallText: formatCall(sheet.doc.generalCall, { hour12: true }),
    url,
    kind,
  })
  const agent = ua ?? userAgent()
  const sms = smsShareHref(text, agent)
  const mail = emailHref({ subject: `Call sheet: ${sheet.doc.title}, ${longDate(sheet.doc.date)}`, body: text })
  const wa = whatsappHref(text)

  return (
    <div className="sh-created">
      <p role="alert" className="sh-warning">
        This link is shown once, copy it now.
      </p>
      <label htmlFor={fieldId} className="sr-only">
        Link
      </label>
      <input id={fieldId} ref={field} readOnly className="sh-input sh-url" value={url} onFocus={(e) => e.currentTarget.select()} />
      <div className="sh-actions">
        <button
          type="button"
          className="ed-btn ed-btn--primary"
          onClick={() => void copyText(url, field.current).then((ok) => setNotice(ok ? 'Link copied.' : 'Copying is not available here: the link is selected, copy it by hand.'))}
        >
          Copy link
        </button>
        {sms ? (
          <a className="ed-btn sh-linkbtn" href={sms} onClick={() => setNotice('Opened your messages app.')}>
            Text message
          </a>
        ) : null}
        {mail ? (
          <a className="ed-btn sh-linkbtn" href={mail} onClick={() => setNotice('Opened your email app.')}>
            Email
          </a>
        ) : null}
        {wa ? (
          <a className="ed-btn sh-linkbtn" href={wa} target="_blank" rel="noopener noreferrer" onClick={() => setNotice('Opened WhatsApp.')}>
            WhatsApp
          </a>
        ) : null}
      </div>
      <p role="status" className="sh-notice">
        {notice}
      </p>
    </div>
  )
}

export function TokenList({
  tokens,
  error,
  onRevoke,
  now = Date.now(),
}: {
  tokens: TokenMeta[] | null
  error: string | null
  onRevoke: (tokenId: string) => Promise<void>
  now?: number
}) {
  const [asking, setAsking] = useState<TokenMeta | null>(null)
  return (
    <section className="sh-section" aria-label="Existing links">
      <h3 className="sh-h">Existing links</h3>
      {error ? (
        <p role="alert" className="sh-error">
          {error}
        </p>
      ) : null}
      {tokens === null ? <p className="muted">Loading links...</p> : null}
      {tokens !== null && tokens.length === 0 ? <p className="muted">No links yet.</p> : null}
      {tokens && tokens.length > 0 ? (
        <ul className="sh-tokens">
          {tokens.map((t) => {
            const status = tokenStatus(t, now)
            return (
              <li key={t.tokenId} className="sh-token">
                <div>
                  <p>
                    <strong>{TIER_NAMES[t.tier]}</strong>
                    {t.label ? <span className="muted"> {t.label}</span> : null}
                  </p>
                  <p className="muted">
                    {status}. {t.usesLeft === null ? 'Unlimited uses' : `${t.usesLeft} ${t.usesLeft === 1 ? 'use' : 'uses'} left`}.{' '}
                    {describeExpiry(t.expiresAt)}.
                  </p>
                </div>
                {status === 'active' ? (
                  <button type="button" className="ed-btn ed-btn--danger" onClick={() => setAsking(t)}>
                    Revoke
                  </button>
                ) : null}
              </li>
            )
          })}
        </ul>
      ) : null}
      {asking ? (
        <ConfirmRevoke
          token={asking}
          onCancel={() => setAsking(null)}
          onConfirm={async () => {
            const t = asking
            setAsking(null)
            await onRevoke(t.tokenId)
          }}
        />
      ) : null}
    </section>
  )
}

export function ConfirmRevoke({ token, onCancel, onConfirm }: { token: TokenMeta; onCancel: () => void; onConfirm: () => void }) {
  const titleId = useId()
  const modal = useModal(onCancel)
  return (
    <dialog {...modal} className="ed-dialog ed-confirm no-print" aria-labelledby={titleId}>
      <div className="ed-dialog__body">
        <h2 id={titleId} className="ed-dialog__title">
          Revoke this {TIER_NAMES[token.tier].toLowerCase()} link?
        </h2>
        <p>Anyone using it will lose access straight away. This cannot be undone.</p>
        <div className="ed-dialog__actions">
          <button type="button" className="ed-btn" onClick={() => modal.ref.current?.close()}>
            Keep it
          </button>
          <button type="button" className="ed-btn ed-btn--primary" onClick={onConfirm}>
            Revoke link
          </button>
        </div>
      </div>
    </dialog>
  )
}
