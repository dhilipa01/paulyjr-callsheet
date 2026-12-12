import { describe, expect, it, vi } from 'vitest'
import { ApiError, createApi } from './api'
import { makeSheet } from '../editor/fixture'

const TOKEN = 'abcdefghijklmnopqrstuv'
const sheet = makeSheet()

const reply = (status: number, body?: unknown) =>
  vi.fn(async () => new Response(body === undefined ? null : JSON.stringify(body), { status })) as unknown as typeof fetch

async function kindOf(promise: Promise<unknown>) {
  try {
    await promise
  } catch (e) {
    return e instanceof ApiError ? e.kind : 'other'
  }
  return 'none'
}

describe('api client', () => {
  it('publishes and returns the first token', async () => {
    const f = reply(201, { id: 'abc', rev: 1, token: TOKEN })
    const out = await createApi(f).publishSheet(sheet)
    expect(out).toEqual({ id: 'abc', rev: 1, token: TOKEN })
    expect(f).toHaveBeenCalledWith('/api/sheets', expect.objectContaining({ method: 'POST' }))
  })

  it('sends the token in the Authorization header and never in the URL', async () => {
    const f = reply(200, { tier: 'priv', rev: 3, doc: sheet.doc, private: {} })
    await createApi(f).fetchSheet('abc', TOKEN, { rev: 3 })
    const [url, init] = vi.mocked(f).mock.calls[0] as [string, RequestInit]
    expect(url).toBe('/api/sheets/abc?rev=3')
    expect(url).not.toContain(TOKEN)
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`)
    expect(init.credentials).toBe('omit')
  })

  it('treats 304 as unchanged', async () => {
    expect(await createApi(reply(304)).fetchSheet('abc', TOKEN, { rev: 2 })).toEqual({ status: 'unchanged' })
  })

  it('drops private data from a view response', async () => {
    const f = reply(200, { tier: 'view', rev: 1, doc: sheet.doc, private: { x: { phone: '123' } } })
    const out = await createApi(f).fetchSheet('abc', TOKEN)
    expect(out.status === 'ok' && out.private).toBeUndefined()
  })

  it('saves with the revision', async () => {
    const f = reply(200, { rev: 5 })
    expect(await createApi(f).saveSheet('abc', TOKEN, sheet, 4)).toEqual({ rev: 5 })
    const init = vi.mocked(f).mock.calls[0]![1] as RequestInit
    expect(JSON.parse(init.body as string).rev).toBe(4)
  })

  it('mints, lists and revokes', async () => {
    const minted = await createApi(reply(201, { tokenId: 't', token: TOKEN, tier: 'view', usesLeft: 1, expiresAt: null, label: null })).mintToken('abc', TOKEN, { tier: 'view', uses: 1 })
    expect(minted.token).toBe(TOKEN)
    const list = await createApi(reply(200, [{ tokenId: 't', tier: 'edit', usesLeft: null, expiresAt: null, revokedAt: null, label: 'x', createdAt: '2026-01-01' }, { bad: 1 }])).listTokens('abc', TOKEN)
    expect(list).toHaveLength(1)
    await expect(createApi(reply(204)).revokeToken('abc', TOKEN, 't')).resolves.toBeUndefined()
  })

  it.each([
    [404, 'not_found'],
    [401, 'not_found'],
    [409, 'conflict'],
    [400, 'invalid'],
    [413, 'too_large'],
    [429, 'rate_limited'],
    [503, 'unavailable'],
    [500, 'unavailable'],
  ])('maps status %i to %s', async (status, kind) => {
    expect(await kindOf(createApi(reply(status, {})).fetchSheet('abc', TOKEN))).toBe(kind)
  })

  it('carries the server revision on a conflict and issue paths on invalid', async () => {
    const conflict = await createApi(reply(409, { error: {}, rev: 9 })).saveSheet('abc', TOKEN, sheet, 1).catch((e: ApiError) => e)
    expect((conflict as ApiError).rev).toBe(9)
    const invalid = await createApi(reply(400, { error: { issues: [{ path: 'doc.title', message: 'x' }] } })).publishSheet(sheet).catch((e: ApiError) => e)
    expect((invalid as ApiError).issues).toEqual(['doc.title'])
  })

  it('reports a network failure without echoing the token', async () => {
    const f = vi.fn(async () => {
      throw new TypeError(`failed ${TOKEN}`)
    }) as unknown as typeof fetch
    const err = await createApi(f).fetchSheet('abc', TOKEN).catch((e: ApiError) => e)
    expect((err as ApiError).kind).toBe('network')
    expect((err as ApiError).message).not.toContain(TOKEN)
  })

  it('aborts after the timeout', async () => {
    const f = vi.fn((_url: string, init?: RequestInit) => new Promise<Response>((_, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    })) as unknown as typeof fetch
    expect(await kindOf(createApi(f, 10).fetchSheet('abc', TOKEN))).toBe('network')
  })

  it('refuses an id that could change the path', async () => {
    const f = reply(200, {})
    expect(await kindOf(createApi(f).fetchSheet('../x', TOKEN))).toBe('not_found')
    expect(f).not.toHaveBeenCalled()
  })
})
