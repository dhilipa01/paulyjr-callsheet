import type { Doc, Private } from '../../core/schema'

export type FileMeta = { id: string; name: string; type: 'application/pdf' | 'image/png' | 'image/jpeg'; size: number }

export type ErrorKind = 'not_found' | 'conflict' | 'invalid' | 'too_large' | 'rate_limited' | 'unavailable' | 'network'
export type TokenTier = 'view' | 'priv' | 'edit'

// The message is fixed per kind: nothing from the request or response (and so no token) can end up in it.
const MESSAGES: Record<ErrorKind, string> = {
  not_found: 'Not found',
  conflict: 'The shared copy changed',
  invalid: 'The sheet is not valid',
  too_large: 'The sheet is too large',
  rate_limited: 'Too many requests',
  unavailable: 'The service is unavailable',
  network: 'The service could not be reached',
}

export class ApiError extends Error {
  readonly kind: ErrorKind
  /** Server revision, only on a conflict. */
  readonly rev: number | null
  /** Paths of the invalid fields, never values. */
  readonly issues: string[]
  constructor(kind: ErrorKind, extra: { rev?: number | null; issues?: string[] } = {}) {
    super(MESSAGES[kind])
    this.name = 'ApiError'
    this.kind = kind
    this.rev = extra.rev ?? null
    this.issues = extra.issues ?? []
  }
}

export type Loaded = { status: 'ok'; tier: TokenTier; rev: number; doc: Doc; private?: Private }
export type FetchResult = Loaded | { status: 'unchanged' }

export type TokenMeta = {
  tokenId: string
  tier: TokenTier
  usesLeft: number | null
  expiresAt: string | null
  revokedAt: string | null
  label: string | null
  createdAt: string
}
export type MintOptions = { tier: TokenTier; uses?: number; expiresInHours?: number; label?: string }
export type Minted = { tokenId: string; token: string; tier: TokenTier; usesLeft: number | null; expiresAt: string | null; label: string | null }

export const TIMEOUT_MS = 10_000
const ID = /^[A-Za-z0-9_-]{1,64}$/
const TIER = new Set<string>(['view', 'priv', 'edit'])

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

export function createApi(fetchImpl: typeof fetch = (...args) => fetch(...args), timeoutMs = TIMEOUT_MS) {
  async function request(path: string, init: { method?: string; token?: string; body?: unknown } = {}): Promise<Response> {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const headers: Record<string, string> = { Accept: 'application/json' }
    if (init.token) headers.Authorization = `Bearer ${init.token}`
    if (init.body !== undefined) headers['Content-Type'] = 'application/json'
    try {
      return await fetchImpl(path, {
        method: init.method ?? 'GET',
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        signal: controller.signal,
        credentials: 'omit',
        cache: 'no-store',
      })
    } catch {
      throw new ApiError('network')
    } finally {
      clearTimeout(timer)
    }
  }

  async function json(res: Response): Promise<unknown> {
    try {
      return (await res.json()) as unknown
    } catch {
      return null
    }
  }

  async function fail(res: Response): Promise<never> {
    const body = await json(res)
    const record = isRecord(body) ? body : {}
    if (res.status === 404 || res.status === 401 || res.status === 403) throw new ApiError('not_found')
    if (res.status === 409) throw new ApiError('conflict', { rev: typeof record.rev === 'number' ? record.rev : null })
    if (res.status === 413) throw new ApiError('too_large')
    if (res.status === 429) throw new ApiError('rate_limited')
    if (res.status === 400) {
      const error = isRecord(record.error) ? record.error : {}
      const issues = Array.isArray(error.issues)
        ? error.issues.flatMap((i) => (isRecord(i) && typeof i.path === 'string' ? [i.path] : []))
        : []
      throw new ApiError('invalid', { issues })
    }
    throw new ApiError('unavailable')
  }

  const sheetPath = (id: string) => {
    if (!ID.test(id)) throw new ApiError('not_found')
    return `/api/sheets/${id}`
  }

  return {
    async publishSheet(sheet: { doc: Doc; private: Private }): Promise<{ id: string; rev: number; token: string }> {
      const res = await request('/api/sheets', { method: 'POST', body: { doc: sheet.doc, private: sheet.private } })
      if (res.status !== 201) return fail(res)
      const body = await json(res)
      if (!isRecord(body) || typeof body.id !== 'string' || typeof body.rev !== 'number' || typeof body.token !== 'string') {
        throw new ApiError('unavailable')
      }
      return { id: body.id, rev: body.rev, token: body.token }
    },

    async fetchSheet(id: string, token: string, opts: { rev?: number } = {}): Promise<FetchResult> {
      const query = opts.rev === undefined ? '' : `?rev=${Math.trunc(opts.rev)}`
      const res = await request(`${sheetPath(id)}${query}`, { token })
      if (res.status === 304) return { status: 'unchanged' }
      if (!res.ok) return fail(res)
      const body = await json(res)
      if (!isRecord(body) || !isRecord(body.doc) || typeof body.rev !== 'number' || typeof body.tier !== 'string' || !TIER.has(body.tier)) {
        throw new ApiError('unavailable')
      }
      const out: Loaded = { status: 'ok', tier: body.tier as TokenTier, rev: body.rev, doc: body.doc as unknown as Doc }
      // A view response never carries contacts, whatever the body says.
      if (out.tier !== 'view' && isRecord(body.private)) out.private = body.private as Private
      return out
    },

    async saveSheet(id: string, token: string, sheet: { doc: Doc; private: Private }, rev: number): Promise<{ rev: number }> {
      const res = await request(sheetPath(id), { method: 'PUT', token, body: { doc: sheet.doc, private: sheet.private, rev } })
      if (!res.ok) return fail(res)
      const body = await json(res)
      if (!isRecord(body) || typeof body.rev !== 'number') throw new ApiError('unavailable')
      return { rev: body.rev }
    },

    async mintToken(id: string, token: string, options: MintOptions): Promise<Minted> {
      const res = await request(`${sheetPath(id)}/tokens`, { method: 'POST', token, body: options })
      if (res.status !== 201) return fail(res)
      const body = await json(res)
      if (!isRecord(body) || typeof body.token !== 'string' || typeof body.tokenId !== 'string' || typeof body.tier !== 'string' || !TIER.has(body.tier)) {
        throw new ApiError('unavailable')
      }
      return {
        tokenId: body.tokenId,
        token: body.token,
        tier: body.tier as TokenTier,
        usesLeft: typeof body.usesLeft === 'number' ? body.usesLeft : null,
        expiresAt: typeof body.expiresAt === 'string' ? body.expiresAt : null,
        label: typeof body.label === 'string' ? body.label : null,
      }
    },

    async listTokens(id: string, token: string): Promise<TokenMeta[]> {
      const res = await request(`${sheetPath(id)}/tokens`, { token })
      if (!res.ok) return fail(res)
      const body = await json(res)
      if (!Array.isArray(body)) throw new ApiError('unavailable')
      return body.flatMap((row): TokenMeta[] => {
        if (!isRecord(row) || typeof row.tokenId !== 'string' || typeof row.tier !== 'string' || !TIER.has(row.tier)) return []
        const str = (v: unknown) => (typeof v === 'string' ? v : null)
        return [
          {
            tokenId: row.tokenId,
            tier: row.tier as TokenTier,
            usesLeft: typeof row.usesLeft === 'number' ? row.usesLeft : null,
            expiresAt: str(row.expiresAt),
            revokedAt: str(row.revokedAt),
            label: str(row.label),
            createdAt: str(row.createdAt) ?? '',
          },
        ]
      })
    },

    async uploadFile(id: string, token: string, file: { name: string; bytes: ArrayBuffer }): Promise<FileMeta> {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), timeoutMs * 3)
      let res: Response
      try {
        res = await fetchImpl(`${sheetPath(id)}/files?name=${encodeURIComponent(file.name)}`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/octet-stream', Accept: 'application/json' },
          body: file.bytes,
          signal: controller.signal,
          credentials: 'omit',
          cache: 'no-store',
        })
      } catch {
        throw new ApiError('network')
      } finally {
        clearTimeout(timer)
      }
      if (res.status !== 201) return fail(res)
      const body = await json(res)
      if (!isRecord(body) || typeof body.id !== 'string' || typeof body.name !== 'string' || typeof body.size !== 'number') {
        throw new ApiError('unavailable')
      }
      const type = body.type
      if (type !== 'application/pdf' && type !== 'image/png' && type !== 'image/jpeg') throw new ApiError('unavailable')
      return { id: body.id, name: body.name, type, size: body.size }
    },

    // The token travels in a header, so a plain link cannot fetch a file: the bytes come back as a Blob.
    async fetchFile(id: string, token: string, fileId: string): Promise<Blob> {
      if (!ID.test(fileId)) throw new ApiError('not_found')
      const res = await request(`${sheetPath(id)}/files/${fileId}`, { token })
      if (!res.ok) return fail(res)
      return res.blob()
    },

    async deleteFile(id: string, token: string, fileId: string): Promise<void> {
      if (!ID.test(fileId)) throw new ApiError('not_found')
      const res = await request(`${sheetPath(id)}/files/${fileId}`, { method: 'DELETE', token })
      if (res.status !== 204) return fail(res)
    },

    async revokeToken(id: string, token: string, tokenId: string): Promise<void> {
      if (!ID.test(tokenId)) throw new ApiError('not_found')
      const res = await request(`${sheetPath(id)}/tokens/${tokenId}`, { method: 'DELETE', token })
      if (res.status !== 204) return fail(res)
    },
  }
}

export type Api = ReturnType<typeof createApi>
