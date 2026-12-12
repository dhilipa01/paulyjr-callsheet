import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseSheet } from '../core/schema.js'
import type { Sheet } from '../core/schema.js'
import { createMemoryStore } from './adapters/memoryStore.js'
import { createApp } from './app.js'

const seedRaw = JSON.parse(readFileSync(new URL('../../examples/seed.json', import.meta.url), 'utf8')) as { sheet: unknown }
const parsed = parseSheet(seedRaw.sheet)
if (!parsed.ok) throw new Error('seed must parse')
const seed: Sheet = parsed.data

const PDF = Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 10])
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])

function setup() {
  const app = createApp(createMemoryStore())
  const call = (path: string, init: RequestInit & { token?: string } = {}) => {
    const { token, headers, ...rest } = init
    return app.request(`/api${path}`, {
      ...rest,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(headers as Record<string, string> | undefined) },
    })
  }
  const create = async () => {
    const res = await call('/sheets', { method: 'POST', body: JSON.stringify(seed), headers: { 'content-type': 'application/json' } })
    return (await res.json()) as { id: string; rev: number; token: string }
  }
  const mint = async (id: string, edit: string, tier: string) => {
    const res = await call(`/sheets/${id}/tokens`, {
      method: 'POST',
      token: edit,
      body: JSON.stringify({ tier }),
      headers: { 'content-type': 'application/json' },
    })
    return ((await res.json()) as { token: string }).token
  }
  const upload = (id: string, token: string | undefined, body: Uint8Array, name = 'call map.pdf') =>
    call(`/sheets/${id}/files?name=${encodeURIComponent(name)}`, { method: 'POST', token, body: Buffer.from(body), headers: { 'content-type': 'application/octet-stream' } })
  // Publish the metadata the way the editor does: a PUT with the attachment list.
  const publish = async (id: string, edit: string, rev: number, attachments: object[]) => {
    const res = await call(`/sheets/${id}`, {
      method: 'PUT',
      token: edit,
      body: JSON.stringify({ doc: { ...seed.doc, attachments }, private: seed.private, rev }),
      headers: { 'content-type': 'application/json' },
    })
    return res.status
  }
  return { call, create, mint, upload, publish }
}

type Meta = { id: string; name: string; type: string; size: number }

describe('file routes', () => {
  it('validates by magic bytes, ignoring the name and declared type', async () => {
    const { create, upload } = setup()
    const { id, token } = await create()
    const text = new TextEncoder().encode('<svg onload="alert(1)"/>')
    expect((await upload(id, token, text, 'logo.png')).status).toBe(400)
    const ok = await upload(id, token, PNG, 'evil.exe')
    expect(ok.status).toBe(201)
    const meta = (await ok.json()) as Meta
    expect(meta).toMatchObject({ name: 'evil.png', type: 'image/png', size: PNG.length })
  })

  it('caps the size at 2 MB and the count at 8', async () => {
    const { create, upload } = setup()
    const { id, token } = await create()
    const big = new Uint8Array(2 * 1024 * 1024 + 1)
    big.set(PDF)
    expect((await upload(id, token, big)).status).toBe(413)
    for (let i = 0; i < 8; i += 1) expect((await upload(id, token, PDF)).status).toBe(201)
    expect((await upload(id, token, PDF)).status).toBe(409)
  })

  it('answers a uniform 404 for missing, wrong-tier and unknown tokens', async () => {
    const { call, create, mint, upload } = setup()
    const { id, token } = await create()
    const view = await mint(id, token, 'view')
    const other = await create()
    expect((await upload(id, undefined, PDF)).status).toBe(404)
    expect((await upload(id, view, PDF)).status).toBe(404)
    expect((await upload(id, other.token, PDF)).status).toBe(404)
    const meta = (await (await upload(id, token, PDF)).json()) as Meta
    const missing = await call(`/sheets/${id}/files/${meta.id}`)
    const wrong = await call(`/sheets/${id}/files/${meta.id}`, { token: other.token })
    expect(missing.status).toBe(404)
    expect(await missing.text()).toBe(await wrong.text())
    expect((await call(`/sheets/${id}/files/not-a-uuid`, { token })).status).toBe(404)
  })

  it('serves with the validated type and hardening headers', async () => {
    const { call, create, mint, upload, publish } = setup()
    const { id, token, rev } = await create()
    const view = await mint(id, token, 'view')
    const pdf = (await (await upload(id, token, PDF, 'Call "Map".txt')).json()) as Meta
    const png = (await (await upload(id, token, PNG, 'pic')).json()) as Meta
    expect(await publish(id, token, rev, [pdf, png])).toBe(200)

    const p = await call(`/sheets/${id}/files/${pdf.id}`, { token: view })
    expect(p.status).toBe(200)
    expect(p.headers.get('content-type')).toBe('application/pdf')
    expect(p.headers.get('content-disposition')).toBe('attachment; filename="Call _Map_.pdf"')
    expect(p.headers.get('x-content-type-options')).toBe('nosniff')
    expect(p.headers.get('content-security-policy')).toContain("default-src 'none'")
    expect(new Uint8Array(await p.arrayBuffer())).toEqual(PDF)

    const i = await call(`/sheets/${id}/files/${png.id}`, { token: view })
    expect(i.headers.get('content-type')).toBe('image/png')
    expect(i.headers.get('content-disposition')).toMatch(/^inline;/)
  })

  it('keeps private files and unpublished uploads from view tokens', async () => {
    const { call, create, mint, upload, publish } = setup()
    const { id, token, rev } = await create()
    const view = await mint(id, token, 'view')
    const priv = await mint(id, token, 'priv')
    const secret = (await (await upload(id, token, PDF, 'deal.pdf')).json()) as Meta
    const draft = (await (await upload(id, token, PDF, 'draft.pdf')).json()) as Meta
    expect(await publish(id, token, rev, [{ ...secret, priv: true }])).toBe(200)

    expect((await call(`/sheets/${id}/files/${secret.id}`, { token: view })).status).toBe(404)
    expect((await call(`/sheets/${id}/files/${secret.id}`, { token: priv })).status).toBe(200)
    expect((await call(`/sheets/${id}/files/${draft.id}`, { token: priv })).status).toBe(404)
    expect((await call(`/sheets/${id}/files/${draft.id}`, { token })).status).toBe(200)
    const sheet = await call(`/sheets/${id}`, { token: view })
    expect(await sheet.text()).not.toContain('deal.pdf')
  })

  it('removes a file with the edit token only', async () => {
    const { call, create, mint, upload } = setup()
    const { id, token } = await create()
    const view = await mint(id, token, 'view')
    const meta = (await (await upload(id, token, PDF)).json()) as Meta
    expect((await call(`/sheets/${id}/files/${meta.id}`, { method: 'DELETE', token: view })).status).toBe(404)
    expect((await call(`/sheets/${id}/files/${meta.id}`, { method: 'DELETE', token })).status).toBe(204)
    expect((await call(`/sheets/${id}/files/${meta.id}`, { token })).status).toBe(404)
  })

  it('does not accept an attachment list when a sheet is created', async () => {
    const { call } = setup()
    const res = await call('/sheets', {
      method: 'POST',
      body: JSON.stringify({ doc: { ...seed.doc, attachments: [{ id: 'x', name: 'a.pdf', type: 'application/pdf', size: 1 }] }, private: seed.private }),
      headers: { 'content-type': 'application/json' },
    })
    const made = (await res.json()) as { id: string; token: string }
    const body = (await (await call(`/sheets/${made.id}`, { token: made.token })).json()) as { doc: { attachments?: unknown } }
    expect(body.doc.attachments).toBeUndefined()
  })
})
