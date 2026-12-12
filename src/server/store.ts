import type { AttachmentType } from '../core/attachments.js'
import type { Sheet } from '../core/schema.js'
import type { Tier } from '../core/tiers.js'

export type TokenInfo = {
  tokenId: string
  sheetId: string
  tier: Tier
  usesLeft: number | null
}

export type TokenMeta = {
  tokenId: string
  tier: Tier
  usesLeft: number | null
  expiresAt: Date | null
  revokedAt: Date | null
  label: string | null
  createdAt: Date
}

export type NewToken = {
  sheetId: string
  tier: Tier
  hash: Buffer
  usesLeft: number | null
  expiresAt: Date | null
  label: string | null
}

export type NewFile = { id: string; name: string; type: AttachmentType; bytes: Buffer }
export type StoredFile = NewFile & { size: number }

export type StoredSheet = { rev: number; sheet: Sheet }

/** Everything the routes need from persistence. Tokens are only ever handled as SHA-256 hashes. */
export interface SheetStore {
  /** Creates the sheet at rev 1 together with its first edit token. */
  createSheet(sheet: Sheet, editTokenHash: Buffer): Promise<{ id: string }>
  getSheet(id: string): Promise<StoredSheet | null>
  /** Saves only if the stored rev equals `rev`; returns false otherwise. Bumps the rev on success. */
  updateSheet(id: string, rev: number, sheet: Sheet): Promise<boolean>
  /**
   * Finds a currently valid token (not revoked, not expired, uses left).
   * With consume true, one use is taken atomically; null when the token is invalid or used up.
   */
  lookupToken(hash: Buffer, consume: boolean): Promise<TokenInfo | null>
  createToken(input: NewToken): Promise<TokenMeta>
  /** Metadata only, never hashes. */
  listTokens(sheetId: string): Promise<TokenMeta[]>
  revokeToken(sheetId: string, tokenId: string): Promise<boolean>
  /** Stores one validated file. False when the sheet already holds `max` files. */
  putFile(sheetId: string, file: NewFile, max: number): Promise<boolean>
  getFile(sheetId: string, fileId: string): Promise<StoredFile | null>
  removeFile(sheetId: string, fileId: string): Promise<boolean>
}
