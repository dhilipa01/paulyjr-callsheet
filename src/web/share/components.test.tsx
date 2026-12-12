import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { makeSheet } from '../editor/fixture'
import type { Doc } from '../../core/schema'
import { filterRecipients, listRecipients, sameSheet, tokenStatus } from './logic'
import type { TokenMeta } from './api'
import { CreatedLink, PublishPanel, TokenList } from './ShareDialog'
import { RecipientsPanel } from './RecipientsPanel'
import { ViewerView } from './ViewerPage'
import { pageTier, shouldPoll, tokenFromHash, viewerReducer, type ViewerState } from './viewerState'

const sheet = makeSheet()
const noop = () => {}
const TOKEN = 'abcdefghijklmnopqrstuv'

describe('PublishPanel', () => {
  it('explains publishing and offers the button', () => {
    const html = renderToStaticMarkup(<PublishPanel issues={[]} busy={false} error={null} onPublish={noop} />)
    expect(html).toContain('Publishing makes a private copy that only people with a link can open. Nobody needs an account.')
    expect(html).toContain('Publish and create links')
    expect(html).not.toContain('disabled')
  })
  it('lists issue paths without values and disables publishing', () => {
    const html = renderToStaticMarkup(
      <PublishPanel issues={[{ path: 'doc.crew.0.name', message: 'Too small' }]} busy={false} error={null} onPublish={noop} />,
    )
    expect(html).toContain('doc.crew.0.name')
    expect(html).toContain('disabled')
  })
  it('shows an error near the button', () => {
    expect(renderToStaticMarkup(<PublishPanel issues={[]} busy={false} error="Too many requests just now." onPublish={noop} />)).toContain('role="alert"')
  })
})

describe('CreatedLink', () => {
  const html = renderToStaticMarkup(<CreatedLink url={`https://x.example/s/a#${TOKEN}`} kind="priv" sheet={sheet} userAgent="Android" />)
  it('warns that the link is shown once', () => {
    expect(html).toContain('This link is shown once, copy it now.')
    expect(html).toContain('readOnly')
  })
  it('offers copy, text, email and WhatsApp', () => {
    for (const label of ['Copy link', 'Text message', 'Email', 'WhatsApp']) expect(html).toContain(label)
    expect(html).toContain('href="sms:?body=')
    expect(html).toContain('href="mailto:?subject=')
    expect(html).toContain('href="https://wa.me/?text=')
    expect(html).toContain('rel="noopener noreferrer"')
  })
})

const meta = (over: Partial<TokenMeta>): TokenMeta => ({
  tokenId: 't1',
  tier: 'view',
  usesLeft: null,
  expiresAt: null,
  revokedAt: null,
  label: null,
  createdAt: '2026-01-01',
  ...over,
})

describe('TokenList', () => {
  const now = Date.parse('2026-06-01T00:00:00Z')
  it('shows tier, uses, expiry, status and a revoke button for active links only', () => {
    const html = renderToStaticMarkup(
      <TokenList
        now={now}
        error={null}
        onRevoke={async () => {}}
        tokens={[
          meta({ tokenId: 'a', tier: 'priv', usesLeft: 1, label: 'Sent to crew', expiresAt: '2026-07-01T00:00:00Z' }),
          meta({ tokenId: 'b', revokedAt: '2026-02-01' }),
          meta({ tokenId: 'c', expiresAt: '2026-05-01T00:00:00Z' }),
        ]}
      />,
    )
    expect(html).toContain('Privileged')
    expect(html).toContain('Sent to crew')
    expect(html).toContain('1 use left')
    expect(html).toContain('Expires 2026-07-01')
    expect(html).toContain('revoked')
    expect(html).toContain('expired')
    expect(html.match(/Revoke/g)).toHaveLength(1)
  })
  it('handles loading, empty and error states', () => {
    expect(renderToStaticMarkup(<TokenList tokens={null} error={null} onRevoke={async () => {}} />)).toContain('Loading links')
    expect(renderToStaticMarkup(<TokenList tokens={[]} error={null} onRevoke={async () => {}} />)).toContain('No links yet')
    expect(renderToStaticMarkup(<TokenList tokens={[]} error="Nope" onRevoke={async () => {}} />)).toContain('role="alert"')
  })
  it('works out the status', () => {
    expect(tokenStatus(meta({ usesLeft: 0 }), now)).toBe('used up')
    expect(tokenStatus(meta({}), now)).toBe('active')
  })
})

describe('RecipientsPanel', () => {
  const props = { sheet, privUrl: null, creating: false, error: null, onCreatePriv: noop }
  const people = listRecipients(sheet).flatMap((g) => g.people)

  it('lists people grouped by department with contact badges and a count', () => {
    const html = renderToStaticMarkup(<RecipientsPanel {...props} />)
    expect(html).toContain('Select call sheet recipients')
    expect(html).toContain(`${people.length} contacts, 0 selected`)
    expect(html).toContain('Select all')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('Production')
  })
  it('shows badges for people with and without contacts', () => {
    const bare = { doc: sheet.doc, private: {} }
    const html = renderToStaticMarkup(<RecipientsPanel {...props} sheet={bare} />)
    expect(html).not.toContain('>email<')
    expect(html).toContain('no phone')
    const first = people[0]!
    const withContact = { doc: sheet.doc, private: { [first.id]: { email: 'a@x.com', phone: '+44 7700 900123' } } }
    const html2 = renderToStaticMarkup(<RecipientsPanel {...props} sheet={withContact} />)
    expect(html2).toContain('>email<')
    expect(html2).toContain('>phone<')
  })
  it('tells the user a privileged link will be created when none exists', () => {
    const html = renderToStaticMarkup(<RecipientsPanel {...props} initialSelected={[people[0]!.id]} />)
    expect(html).toContain('this will create one')
    expect(html).toContain('Create privileged link')
    expect(html).not.toContain('Email selected')
  })
  it('offers send buttons once a privileged link exists, skipping people without contacts', () => {
    const [a, b] = people
    const withContact = { doc: sheet.doc, private: { [a!.id]: { email: 'a@x.com', phone: '+44 7700 900123' } } }
    const html = renderToStaticMarkup(
      <RecipientsPanel {...props} sheet={withContact} privUrl={`https://x.example/s/i#${TOKEN}`} initialSelected={[a!.id, b!.id]} userAgent="Android" />,
    )
    expect(html).toContain('href="mailto:?bcc=a%40x.com')
    expect(html).toContain('href="sms:+447700900123?body=')
    expect(html).toContain('1 skipped for email')
    expect(html).toContain('1 skipped for text')
  })
  it('says so when there are too many recipients for one email', () => {
    const [a] = people
    const private_ = Object.fromEntries(people.map((p, i) => [p.id, { email: `${'x'.repeat(40)}${i}@example.com` }]))
    const many = { doc: { ...sheet.doc, crew: Array.from({ length: 80 }, (_, i) => ({ ...sheet.doc.crew[0]!, id: `c${i}`, name: `N${i}` })), talent: sheet.doc.talent.slice(0, 1) }, private: {} }
    many.private = Object.fromEntries(many.doc.crew.map((c, i) => [c.id, { email: `${'x'.repeat(40)}${i}@example.com` }]))
    const ids = many.doc.crew.map((c) => c.id)
    expect(a).toBeDefined()
    expect(Object.keys(private_).length).toBeGreaterThan(0)
    const html = renderToStaticMarkup(<RecipientsPanel {...props} sheet={many} privUrl={`https://x.example/s/i#${TOKEN}`} initialSelected={ids} />)
    expect(html).toContain('Too many recipients to send in one go: copy the link and message instead.')
    expect(html).toContain('Copy message')
  })
})

describe('recipient helpers', () => {
  it('filters by name, position or department', () => {
    const groups = listRecipients(sheet)
    const first = groups[0]!.people[0]!
    expect(filterRecipients(groups, first.name.toUpperCase()).flatMap((g) => g.people).map((p) => p.id)).toContain(first.id)
    expect(filterRecipients(groups, 'zzzz-nobody')).toEqual([])
    expect(filterRecipients(groups, '  ')).toBe(groups)
  })
  it('compares sheets regardless of key order', () => {
    const reordered = JSON.parse(JSON.stringify({ private: sheet.private, doc: Object.fromEntries(Object.entries(sheet.doc).reverse()) }))
    expect(sameSheet(sheet, reordered)).toBe(true)
    expect(sameSheet(sheet, { ...sheet, doc: { ...sheet.doc, title: 'Changed' } })).toBe(false)
  })
})

describe('viewer state', () => {
  const doc = sheet.doc as Doc
  const priv = { [sheet.doc.crew[0]!.id]: { phone: '+44 7700 900123', email: 'secret@example.com' } }

  it('reads the token from the hash', () => {
    expect(tokenFromHash(`#${TOKEN}`)).toBe(TOKEN)
    expect(tokenFromHash('')).toBeNull()
    expect(tokenFromHash('#a b')).toBeNull()
    expect(tokenFromHash(`#${'a'.repeat(65)}`)).toBeNull()
  })
  it('moves through load, poll, failure and retry', () => {
    let s: ViewerState = { status: 'loading' }
    s = viewerReducer(s, { type: 'result', result: { status: 'ok', tier: 'priv', rev: 1, doc, private: priv } })
    expect(s.status).toBe('ready')
    expect(shouldPoll(s, true)).toBe(true)
    expect(shouldPoll(s, false)).toBe(false)
    expect(viewerReducer(s, { type: 'result', result: { status: 'unchanged' } })).toBe(s)
    const paused = viewerReducer(s, { type: 'failed', kind: 'network' })
    expect(paused.status === 'ready' && paused.paused).toBe(true)
    expect(shouldPoll(paused, true)).toBe(false)
    const resumed = viewerReducer(paused, { type: 'retry' })
    expect(shouldPoll(resumed, true)).toBe(true)
    expect(viewerReducer(s, { type: 'failed', kind: 'not_found' })).toEqual({ status: 'error', kind: 'not_found' })
    expect(viewerReducer({ status: 'loading' }, { type: 'failed', kind: 'unavailable' })).toEqual({ status: 'error', kind: 'unavailable' })
    expect(viewerReducer({ status: 'error', kind: 'unavailable' }, { type: 'retry' })).toEqual({ status: 'loading' })
    expect(pageTier('edit')).toBe('priv')
    expect(pageTier('view')).toBe('view')
  })
  it('never keeps contacts for a view tier', () => {
    const s = viewerReducer({ status: 'loading' }, { type: 'result', result: { status: 'ok', tier: 'view', rev: 1, doc, private: priv } })
    expect(s.status === 'ready' && s.private).toEqual({})
  })
})

describe('ViewerView', () => {
  const doc = sheet.doc
  const contactId = doc.crew[0]!.id
  const priv = { [contactId]: { phone: '+44 7700 900123', email: 'secret.person@example.com' } }
  const ready = (tier: 'view' | 'priv' | 'edit', withPrivate: boolean): ViewerState => ({ status: 'ready', tier, rev: 1, doc, private: withPrivate ? priv : {}, paused: false })

  it('shows loading and error states in plain words', () => {
    expect(renderToStaticMarkup(<ViewerView state={{ status: 'loading' }} />)).toContain('Opening the call sheet...')
    expect(renderToStaticMarkup(<ViewerView state={{ status: 'error', kind: 'not_found' }} />)).toContain(
      'This link is not valid any more. Ask the sender for a new one.',
    )
    const down = renderToStaticMarkup(<ViewerView state={{ status: 'error', kind: 'unavailable' }} />)
    expect(down).toContain('The call sheet could not be reached. Try again.')
    expect(down).toContain('Retry')
  })
  it('never renders contact details for a view tier, even if the state held them', () => {
    const html = renderToStaticMarkup(<ViewerView state={ready('view', true)} />)
    expect(html).toContain('You are viewing a shared copy')
    expect(html).not.toContain('secret.person@example.com')
    expect(html).not.toContain('tel:')
    expect(html).not.toContain('mailto:')
  })
  it('shows contacts for the privileged tier and an edit button for the edit tier', () => {
    const privHtml = renderToStaticMarkup(<ViewerView state={ready('priv', true)} />)
    expect(privHtml).toContain('tel:+447700900123')
    expect(privHtml).not.toContain('Edit this sheet')
    const editHtml = renderToStaticMarkup(<ViewerView state={ready('edit', true)} />)
    expect(editHtml).toContain('Edit this sheet')
    expect(editHtml).toContain('Update the shared copy')
  })
})
