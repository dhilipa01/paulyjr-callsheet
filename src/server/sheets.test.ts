import { readFileSync } from 'node:fs'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseSheet } from '../core/schema.js'
import type { Sheet } from '../core/schema.js'
import { createMemoryStore } from './adapters/memoryStore.js'
import { createApp } from './app.js'

const seedRaw = JSON.parse(readFileSync(new URL('../../examples/seed.json', import.meta.url), 'utf8')) as {
  sheet: unknown
}
const parsedSeed = parseSheet(seedRaw.sheet)
if (!parsedSeed.ok) throw new Error('seed must parse')
const seed: Sheet = parsedSeed.data
const contacts = Object.values(seed.private).flatMap((c) => [c.phone, c.email].filter((v): v is string => !!v))

const NOT_FOUND = { error: { code: 'not_found', message: 'Not found' } }

function setup() {
  const app = createApp(createMemoryStore())
  const call = (path: string, init: RequestInit & { token?: string; ip?: string } = {}) => {
    const { token, ip, headers, ...rest } = init
    return app.request(`/api${path}`, {
      ...rest,
      headers: {
        ...(token ? { authorization: `Bearer ${token}` } : {}),
        ...(ip ? { 'x-forwarded-for': ip } : {}),
        ...(rest.body ? { 'content-type': 'application/json' } : {}),
        ...(headers as Record<string, string> | undefined),
      },
    })
  }
  const json = (body: unknown) => JSON.stringify(body)
  const create = async (sheet: unknown = seed) => {
    const res = await call('/sheets', { method: 'POST', body: json(sheet) })
    return (await res.json()) as { id: string; rev: number; token: string }
  }
  const mint = async (id: string, edit: string, body: object) => {
    const res = await call(`/sheets/${id}/tokens`, { method: 'POST', token: edit, body: json(body) })
    return (await res.json()) as { tokenId: string; token: string }
  }
  return { app, call, json, create, mint }
}

afterEach(() => vi.useRealTimers())

describe('sheet API', () => {
  it('creates a sheet and returns an edit token once', async () => {
    const { call, json } = setup()
    const res = await call('/sheets', { method: 'POST', body: json(seed) })
    expect(res.status).toBe(201)
    const body = (await res.json()) as { id: string; rev: number; token: string }
    expect(body.rev).toBe(1)
    expect(body.token).toMatch(/^[A-Za-z0-9_-]{22}$/)
  })

  it('serves each tier its own projection', async () => {
    const { call, create, mint } = setup()
    const { id, token: edit } = await create()
    const view = await mint(id, edit, { tier: 'view' })
    const priv = await mint(id, edit, { tier: 'priv' })

    const v = await call(`/sheets/${id}`, { token: view.token })
    const vText = await v.text()
    expect(v.headers.get('cache-control')).toBe('private, no-cache')
    expect(v.headers.get('etag')).toBe('"1"')
    expect(Object.keys(JSON.parse(vText) as object)).not.toContain('private')
    expect(contacts.length).toBeGreaterThan(0)
    for (const c of contacts) expect(vText).not.toContain(c)

    for (const t of [priv.token, edit]) {
      const res = await call(`/sheets/${id}`, { token: t })
      const body = (await res.json()) as { private: object; rev: number }
      expect(body.rev).toBe(1)
      expect(Object.keys(body.private).length).toBeGreaterThan(0)
    }
  })

  it('empties a hidden extras section for view', async () => {
    const { call, create, mint } = setup()
    expect(seed.doc.extras.length).toBeGreaterThan(0)
    const hidden = structuredClone(seed)
    hidden.doc.hidden = ['extras']
    const { id, token: edit } = await create(hidden)
    const view = await mint(id, edit, { tier: 'view' })
    const body = (await (await call(`/sheets/${id}`, { token: view.token })).json()) as { doc: { extras: unknown[] } }
    expect(body.doc.extras).toEqual([])
    const full = (await (await call(`/sheets/${id}`, { token: edit })).json()) as { doc: { extras: unknown[] } }
    expect(full.doc.extras.length).toBeGreaterThan(0)
  })

  it('answers every auth failure with the same 404', async () => {
    const { call, create, mint } = setup()
    const a = await create()
    const b = await create()
    const view = await mint(a.id, a.token, { tier: 'view' })
    const cases: (string | undefined)[] = [undefined, 'short', 'x'.repeat(22), b.token, view.token + 'x']
    const bodies: string[] = []
    for (const token of cases) {
      const res = await call(`/sheets/${a.id}`, { token })
      expect(res.status).toBe(404)
      bodies.push(await res.text())
    }
    const malformed = await call(`/sheets/${a.id}`, { headers: { authorization: 'Basic abc' } })
    bodies.push(await malformed.text())
    const badId = await call('/sheets/not-a-uuid', { token: a.token })
    bodies.push(await badId.text())
    for (const text of bodies) expect(JSON.parse(text)).toEqual(NOT_FOUND)
    expect(new Set(bodies).size).toBe(1)
  })

  it('rejects a stale rev with 409 and bumps the rev on success', async () => {
    const { call, create, json } = setup()
    const { id, token } = await create()
    const ok = await call(`/sheets/${id}`, { method: 'PUT', token, body: json({ ...seed, rev: 1 }) })
    expect(ok.status).toBe(200)
    expect(await ok.json()).toEqual({ rev: 2 })
    const stale = await call(`/sheets/${id}`, { method: 'PUT', token, body: json({ ...seed, rev: 1 }) })
    expect(stale.status).toBe(409)
    const body = (await stale.json()) as { error: { code: string }; rev: number }
    expect(body.error.code).toBe('conflict')
    expect(body.rev).toBe(2)
  })

  it('only lets edit tokens mint, list and revoke', async () => {
    const { call, create, mint, json } = setup()
    const { id, token: edit } = await create()
    const view = await mint(id, edit, { tier: 'view' })
    const priv = await mint(id, edit, { tier: 'priv' })
    for (const t of [view.token, priv.token]) {
      const res = await call(`/sheets/${id}/tokens`, { method: 'POST', token: t, body: json({ tier: 'view' }) })
      expect(res.status).toBe(404)
      expect(await res.json()).toEqual(NOT_FOUND)
      expect((await call(`/sheets/${id}/tokens`, { token: t })).status).toBe(404)
      expect((await call(`/sheets/${id}`, { method: 'PUT', token: t, body: json({ ...seed, rev: 1 }) })).status).toBe(404)
    }
    const list = (await (await call(`/sheets/${id}/tokens`, { token: edit })).json()) as Record<string, unknown>[]
    expect(list).toHaveLength(3)
    expect(JSON.stringify(list)).not.toContain(view.token)
    expect(Object.keys(list[0] ?? {}).sort()).toEqual(
      ['createdAt', 'expiresAt', 'label', 'revokedAt', 'tier', 'tokenId', 'usesLeft'],
    )
  })

  it('rejects a bad token request', async () => {
    const { call, create, json } = setup()
    const { id, token } = await create()
    for (const body of [{ tier: 'root' }, { tier: 'view', uses: 0 }, { tier: 'view', expiresInHours: 9000 }, { tier: 'view', label: 'x'.repeat(61) }]) {
      const res = await call(`/sheets/${id}/tokens`, { method: 'POST', token, body: json(body) })
      expect(res.status).toBe(400)
    }
  })

  it('lets a one-use token work once', async () => {
    const { call, create, mint } = setup()
    const { id, token: edit } = await create()
    const once = await mint(id, edit, { tier: 'view', uses: 1 })
    expect((await call(`/sheets/${id}`, { token: once.token })).status).toBe(200)
    const second = await call(`/sheets/${id}`, { token: once.token })
    expect(second.status).toBe(404)
    expect(await second.json()).toEqual(NOT_FOUND)
  })

  it('does not spend a one-use token on a 304', async () => {
    const { call, create, mint } = setup()
    const { id, token: edit } = await create()
    const once = await mint(id, edit, { tier: 'view', uses: 1 })
    expect((await call(`/sheets/${id}?rev=1`, { token: once.token })).status).toBe(304)
    const cond = await call(`/sheets/${id}`, { token: once.token, headers: { 'if-none-match': '"1"' } })
    expect(cond.status).toBe(304)
    expect(await cond.text()).toBe('')
    expect((await call(`/sheets/${id}`, { token: once.token })).status).toBe(200)
    expect((await call(`/sheets/${id}`, { token: once.token })).status).toBe(404)
  })

  it('sends a body when the rev has moved on', async () => {
    const { call, create } = setup()
    const { id, token } = await create()
    expect((await call(`/sheets/${id}?rev=0`, { token })).status).toBe(200)
  })

  it('stops an expired token', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const { call, create, mint } = setup()
    const { id, token: edit } = await create()
    const t = await mint(id, edit, { tier: 'view', expiresInHours: 1 })
    expect((await call(`/sheets/${id}`, { token: t.token })).status).toBe(200)
    vi.setSystemTime(Date.now() + 2 * 3_600_000)
    expect((await call(`/sheets/${id}`, { token: t.token })).status).toBe(404)
  })

  it('stops a revoked token', async () => {
    const { call, create, mint } = setup()
    const { id, token: edit } = await create()
    const t = await mint(id, edit, { tier: 'view' })
    const del = await call(`/sheets/${id}/tokens/${t.tokenId}`, { method: 'DELETE', token: edit })
    expect(del.status).toBe(204)
    expect((await call(`/sheets/${id}`, { token: t.token })).status).toBe(404)
  })

  it('rejects an oversized body with 413', async () => {
    const { call } = setup()
    const big = JSON.stringify({ pad: 'x'.repeat(300 * 1024) })
    const res = await call('/sheets', { method: 'POST', body: big })
    expect(res.status).toBe(413)
    const lying = await call('/sheets', { method: 'POST', body: '{}', headers: { 'content-length': '999999' } })
    expect(lying.status).toBe(413)
  })

  it('reports invalid bodies without echoing values', async () => {
    const { call, json } = setup()
    const secret = 'SECRET-VALUE-9f3a'
    const bad = structuredClone(seed) as unknown as { doc: Record<string, unknown> }
    bad.doc.title = { nested: secret }
    bad.doc.date = secret
    const res = await call('/sheets', { method: 'POST', body: json(bad) })
    expect(res.status).toBe(400)
    const text = await res.text()
    expect(text).not.toContain(secret)
    const body = JSON.parse(text) as { error: { code: string; issues: { path: string }[] } }
    expect(body.error.code).toBe('invalid')
    expect(body.error.issues.length).toBeGreaterThan(0)
    const notJson = await call('/sheets', { method: 'POST', body: `{${secret}` })
    expect(notJson.status).toBe(400)
    expect(await notJson.text()).not.toContain(secret)
  })

  it('limits creation to 10 per hour per IP', async () => {
    const { call, json } = setup()
    for (let i = 0; i < 10; i++) {
      expect((await call('/sheets', { method: 'POST', body: json(seed), ip: '9.9.9.9, 1.1.1.1' })).status).toBe(201)
    }
    expect((await call('/sheets', { method: 'POST', body: json(seed), ip: '9.9.9.9' })).status).toBe(429)
    expect((await call('/sheets', { method: 'POST', body: json(seed), ip: '8.8.8.8' })).status).toBe(201)
  })
})

describe('app wiring', () => {
  it('keeps /api/health unchanged without a database', async () => {
    const res = await createApp(null).request('/api/health')
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ok: true, db: 'unconfigured', rls: null, version: expect.any(String) as string })
  })

  it('answers 503 on sheet routes without a store', async () => {
    const app = createApp(null)
    for (const [method, path] of [['POST', '/api/sheets'], ['GET', '/api/sheets/abc'], ['DELETE', '/api/sheets/a/tokens/b']] as const) {
      const res = await app.request(path, { method })
      expect(res.status).toBe(503)
      expect(((await res.json()) as { error: { code: string } }).error.code).toBe('unavailable')
    }
  })

  it('keeps no-store on non-sheet responses', async () => {
    const res = await createApp(null).request('/api/health')
    expect(res.headers.get('cache-control')).toBe('no-store')
    expect(res.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })
})
