import { randomUUID } from 'node:crypto'
import type { NewToken, SheetStore, StoredFile, StoredSheet, TokenInfo, TokenMeta } from '../store.js'

type Row = TokenMeta & { sheetId: string; hashHex: string }

/** In-memory store for tests. The clock is injectable so expiry can be tested. */
export function createMemoryStore(now: () => Date = () => new Date()): SheetStore {
  const sheets = new Map<string, StoredSheet>()
  const tokens: Row[] = []
  const files = new Map<string, StoredFile>()
  const key = (sheetId: string, fileId: string) => `${sheetId}/${fileId}`

  const insert = (input: NewToken): Row => {
    const row: Row = {
      tokenId: randomUUID(),
      sheetId: input.sheetId,
      hashHex: input.hash.toString('hex'),
      tier: input.tier,
      usesLeft: input.usesLeft,
      expiresAt: input.expiresAt,
      revokedAt: null,
      label: input.label,
      createdAt: now(),
    }
    tokens.push(row)
    return row
  }

  const meta = ({ tokenId, tier, usesLeft, expiresAt, revokedAt, label, createdAt }: Row): TokenMeta => ({
    tokenId, tier, usesLeft, expiresAt, revokedAt, label, createdAt,
  })

  return {
    createSheet(sheet, editTokenHash) {
      const id = randomUUID()
      sheets.set(id, { rev: 1, sheet: structuredClone(sheet) })
      insert({ sheetId: id, tier: 'edit', hash: editTokenHash, usesLeft: null, expiresAt: null, label: null })
      return Promise.resolve({ id })
    },
    getSheet(id) {
      const found = sheets.get(id)
      return Promise.resolve(found ? { rev: found.rev, sheet: structuredClone(found.sheet) } : null)
    },
    updateSheet(id, rev, sheet) {
      const found = sheets.get(id)
      if (!found || found.rev !== rev) return Promise.resolve(false)
      sheets.set(id, { rev: rev + 1, sheet: structuredClone(sheet) })
      return Promise.resolve(true)
    },
    lookupToken(hash, consume) {
      const hex = hash.toString('hex')
      const row = tokens.find((t) => t.hashHex === hex)
      const live =
        row !== undefined &&
        row.revokedAt === null &&
        (row.expiresAt === null || row.expiresAt > now()) &&
        (row.usesLeft === null || row.usesLeft > 0)
      if (!live) return Promise.resolve(null)
      if (consume && row.usesLeft !== null) row.usesLeft -= 1
      const info: TokenInfo = { tokenId: row.tokenId, sheetId: row.sheetId, tier: row.tier, usesLeft: row.usesLeft }
      return Promise.resolve(info)
    },
    createToken(input) {
      return Promise.resolve(meta(insert(input)))
    },
    listTokens(sheetId) {
      return Promise.resolve(tokens.filter((t) => t.sheetId === sheetId).map(meta))
    },
    revokeToken(sheetId, tokenId) {
      const row = tokens.find((t) => t.sheetId === sheetId && t.tokenId === tokenId)
      if (!row) return Promise.resolve(false)
      row.revokedAt ??= now()
      return Promise.resolve(true)
    },
    putFile(sheetId, file, max) {
      if (!sheets.has(sheetId)) return Promise.resolve(false)
      const held = [...files.keys()].filter((k) => k.startsWith(`${sheetId}/`)).length
      if (held >= max) return Promise.resolve(false)
      files.set(key(sheetId, file.id), { ...file, bytes: Buffer.from(file.bytes), size: file.bytes.length })
      return Promise.resolve(true)
    },
    getFile(sheetId, fileId) {
      return Promise.resolve(files.get(key(sheetId, fileId)) ?? null)
    },
    removeFile(sheetId, fileId) {
      return Promise.resolve(files.delete(key(sheetId, fileId)))
    },
  }
}
