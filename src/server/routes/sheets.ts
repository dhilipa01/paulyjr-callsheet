import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import type { Context } from 'hono'
import { MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES, checkAttachment, sanitiseFileName } from '../../core/attachments.js'
import { parseSheet } from '../../core/schema.js'
import { projectSheet } from '../../core/tiers.js'
import type { Tier } from '../../core/tiers.js'
import { createRateLimiter } from '../rateLimit.js'
import type { SheetStore, TokenInfo } from '../store.js'
import { hashToken, newToken } from '../tokens.js'

const MAX_BODY_BYTES = 256 * 1024
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BEARER = /^Bearer ([A-Za-z0-9_-]{22})$/

const notFound = (c: Context) => c.json({ error: { code: 'not_found', message: 'Not found' } }, 404)

type Parsed = { ok: true; value: unknown } | { ok: false; res: Response }

// Reads a JSON body without echoing any of it back. Size is checked on the header and on the real text.
async function readJson(c: Context): Promise<Parsed> {
  const tooBig = () => ({
    ok: false as const,
    res: c.json({ error: { code: 'too_large', message: 'Body too large' } }, 413),
  })
  const declared = Number(c.req.header('content-length') ?? 0)
  if (declared > MAX_BODY_BYTES) return tooBig()
  const text = await c.req.text()
  if (Buffer.byteLength(text, 'utf8') > MAX_BODY_BYTES) return tooBig()
  try {
    return { ok: true, value: JSON.parse(text) as unknown }
  } catch {
    return { ok: false, res: c.json({ error: { code: 'invalid', message: 'Body is not valid JSON', issues: [] } }, 400) }
  }
}

// Reads the raw body up to a cap without buffering more than the cap, whatever the headers claim.
async function readBytes(c: Context, max: number): Promise<Buffer | null> {
  if (Number(c.req.header('content-length') ?? 0) > max) return null
  const reader = c.req.raw.body?.getReader()
  if (!reader) return Buffer.alloc(0)
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  return Buffer.concat(chunks)
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

const invalid = (c: Context, issues: { path: string; message: string }[]) =>
  c.json({ error: { code: 'invalid', message: 'Invalid input', issues } }, 400)

function parseTokenRequest(body: unknown) {
  if (!isRecord(body)) return null
  const { tier, uses, expiresInHours, label } = body
  if (tier !== 'view' && tier !== 'priv' && tier !== 'edit') return null
  const intIn = (v: unknown, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= max
  if (uses !== undefined && !intIn(uses, 1000)) return null
  if (expiresInHours !== undefined && !intIn(expiresInHours, 8760)) return null
  if (label !== undefined && (typeof label !== 'string' || label.length > 60)) return null
  return {
    tier: tier as Tier,
    uses: uses as number | undefined,
    expiresInHours: expiresInHours as number | undefined,
    label: label as string | undefined,
  }
}

export function sheetRoutes(store: SheetStore): Hono {
  const app = new Hono()
  // A speed bump only: serverless instances do not share memory, so each warm instance counts on its
  // own. The real limit is a Vercel firewall rule the owner adds.
  const limiter = createRateLimiter(10, 60 * 60 * 1000)

  // Every failure (missing, malformed, unknown, revoked, expired, used up, wrong sheet, wrong tier)
  // returns null so the caller answers the same 404 and the cause is never revealed.
  async function authenticate(
    c: Context,
    sheetId: string,
    allowed: readonly Tier[],
    consume: boolean,
  ): Promise<TokenInfo | null> {
    if (!UUID.test(sheetId)) return null
    const match = (c.req.header('authorization') ?? '').match(BEARER)
    if (!match?.[1]) return null
    const hash = hashToken(match[1])
    const peek = await store.lookupToken(hash, false)
    if (!peek || peek.sheetId !== sheetId || !allowed.includes(peek.tier)) return null
    return consume ? store.lookupToken(hash, true) : peek
  }

  app.post('/', async (c) => {
    const ip = c.req.header('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
    if (!limiter.allow(ip)) {
      return c.json({ error: { code: 'rate_limited', message: 'Too many sheets created, try later' } }, 429)
    }
    const body = await readJson(c)
    if (!body.ok) return body.res
    const parsed = parseSheet(body.value)
    if (!parsed.ok) return invalid(c, parsed.issues)
    // A new sheet holds no files yet, so any attachment list in the body would point nowhere.
    const fresh = structuredClone(parsed.data)
    delete fresh.doc.attachments
    const token = newToken()
    const { id } = await store.createSheet(fresh, hashToken(token))
    return c.json({ id, rev: 1, token }, 201)
  })

  app.get('/:id', async (c) => {
    const id = c.req.param('id')
    // Peek first so a 304 poll does not spend a use; consume only when a body is sent.
    const peek = await authenticate(c, id, ['view', 'priv', 'edit'], false)
    if (!peek) return notFound(c)
    const stored = await store.getSheet(id)
    if (!stored) return notFound(c)

    const etag = `"${stored.rev}"`
    c.header('ETag', etag)
    c.header('Cache-Control', 'private, no-cache')
    if (c.req.header('if-none-match') === etag || c.req.query('rev') === String(stored.rev)) {
      return c.body(null, 304)
    }
    const spent = await authenticate(c, id, ['view', 'priv', 'edit'], true)
    if (!spent) return notFound(c)
    const projection = projectSheet(stored.sheet, spent.tier)
    return c.json({ ...projection, rev: stored.rev })
  })

  app.put('/:id', async (c) => {
    const id = c.req.param('id')
    if (!(await authenticate(c, id, ['edit'], true))) return notFound(c)
    const body = await readJson(c)
    if (!body.ok) return body.res
    if (!isRecord(body.value) || !Number.isInteger(body.value.rev)) {
      return invalid(c, [{ path: 'rev', message: 'Expected an integer' }])
    }
    const { rev, ...rest } = body.value
    const parsed = parseSheet(rest)
    if (!parsed.ok) return invalid(c, parsed.issues)
    if (!(await store.updateSheet(id, rev as number, parsed.data))) {
      const current = await store.getSheet(id)
      return c.json({ error: { code: 'conflict', message: 'Sheet changed since it was loaded' }, rev: current?.rev ?? null }, 409)
    }
    return c.json({ rev: (rev as number) + 1 })
  })

  // Files. Upload and removal need the edit token; reading follows the sheet's tiers. Every refusal is the same 404.
  app.post('/:id/files', async (c) => {
    const id = c.req.param('id')
    if (!(await authenticate(c, id, ['edit'], true))) return notFound(c)
    const bytes = await readBytes(c, MAX_ATTACHMENT_BYTES)
    if (!bytes) return c.json({ error: { code: 'too_large', message: 'File too large' } }, 413)
    const check = checkAttachment(bytes)
    if (!check.ok) {
      return check.reason === 'too_large'
        ? c.json({ error: { code: 'too_large', message: 'File too large' } }, 413)
        : c.json({ error: { code: 'invalid', message: 'Only PDF, PNG and JPEG files are accepted', issues: [] } }, 400)
    }
    const name = sanitiseFileName(c.req.query('name') ?? '', check.type)
    const fileId = randomUUID()
    if (!(await store.putFile(id, { id: fileId, name, type: check.type, bytes }, MAX_ATTACHMENTS))) {
      return c.json({ error: { code: 'too_many', message: `At most ${MAX_ATTACHMENTS} files` } }, 409)
    }
    return c.json({ id: fileId, name, type: check.type, size: bytes.length }, 201)
  })

  app.get('/:id/files/:fileId', async (c) => {
    const id = c.req.param('id')
    const fileId = c.req.param('fileId')
    const info = await authenticate(c, id, ['view', 'priv', 'edit'], false)
    if (!info || !UUID.test(fileId)) return notFound(c)
    const stored = await store.getSheet(id)
    if (!stored) return notFound(c)
    // Viewers only get files the published sheet lists for their tier; an editor may also preview a fresh upload.
    if (info.tier !== 'edit') {
      const listed = stored.sheet.doc.attachments?.find((f) => f.id === fileId)
      if (!listed || (listed.priv === true && info.tier === 'view')) return notFound(c)
    }
    const file = await store.getFile(id, fileId)
    if (!file) return notFound(c)
    c.header('Content-Type', file.type)
    c.header('Content-Length', String(file.bytes.length))
    c.header('X-Content-Type-Options', 'nosniff')
    c.header('Cache-Control', 'private, no-store')
    c.header('Content-Security-Policy', "default-src 'none'; sandbox")
    c.header('Content-Disposition', `${file.type === 'application/pdf' ? 'attachment' : 'inline'}; filename="${file.name}"`)
    return c.body(new Uint8Array(file.bytes))
  })

  app.delete('/:id/files/:fileId', async (c) => {
    const id = c.req.param('id')
    const fileId = c.req.param('fileId')
    if (!(await authenticate(c, id, ['edit'], true))) return notFound(c)
    if (!UUID.test(fileId) || !(await store.removeFile(id, fileId))) return notFound(c)
    return c.body(null, 204)
  })

  app.post('/:id/tokens', async (c) => {
    const id = c.req.param('id')
    if (!(await authenticate(c, id, ['edit'], true))) return notFound(c)
    const body = await readJson(c)
    if (!body.ok) return body.res
    const req = parseTokenRequest(body.value)
    if (!req) return invalid(c, [{ path: '', message: 'Invalid token request' }])
    const token = newToken()
    const meta = await store.createToken({
      sheetId: id,
      tier: req.tier,
      hash: hashToken(token),
      usesLeft: req.uses ?? null,
      expiresAt: req.expiresInHours === undefined ? null : new Date(Date.now() + req.expiresInHours * 3_600_000),
      label: req.label ?? null,
    })
    return c.json(
      { tokenId: meta.tokenId, token, tier: meta.tier, usesLeft: meta.usesLeft, expiresAt: meta.expiresAt, label: meta.label },
      201,
    )
  })

  app.get('/:id/tokens', async (c) => {
    const id = c.req.param('id')
    if (!(await authenticate(c, id, ['edit'], true))) return notFound(c)
    return c.json(await store.listTokens(id))
  })

  app.delete('/:id/tokens/:tokenId', async (c) => {
    const id = c.req.param('id')
    if (!(await authenticate(c, id, ['edit'], true))) return notFound(c)
    const tokenId = c.req.param('tokenId')
    if (!UUID.test(tokenId) || !(await store.revokeToken(id, tokenId))) return notFound(c)
    return c.body(null, 204)
  })

  return app
}
