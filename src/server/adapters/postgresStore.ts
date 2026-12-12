import type postgres from 'postgres'
import type { AttachmentType } from '../../core/attachments.js'
import type { Tier } from '../../core/tiers.js'
import type { SheetStore, TokenInfo, TokenMeta } from '../store.js'

type TokenRow = { id: string; sheet_id: string; tier: Tier; uses_left: number | null }

type MetaRow = {
  id: string
  tier: Tier
  uses_left: number | null
  expires_at: Date | null
  revoked_at: Date | null
  label: string | null
  created_at: Date
}

const toInfo = (r: TokenRow): TokenInfo => ({
  tokenId: r.id,
  sheetId: r.sheet_id,
  tier: r.tier,
  usesLeft: r.uses_left,
})

const toMeta = (r: MetaRow): TokenMeta => ({
  tokenId: r.id,
  tier: r.tier,
  usesLeft: r.uses_left,
  expiresAt: r.expires_at,
  revokedAt: r.revoked_at,
  label: r.label,
  createdAt: r.created_at,
})

/** All SQL is parameterised through postgres.js tagged templates. */
export function createPostgresStore(sql: postgres.Sql): SheetStore {
  return {
    async createSheet(sheet, editTokenHash) {
      return sql.begin(async (tx) => {
        const [row] = await tx<{ id: string }[]>`
          insert into sheets (doc, private)
          values (${tx.json(sheet.doc)}, ${tx.json(sheet.private)})
          returning id`
        if (!row) throw new Error('insert failed')
        await tx`
          insert into share_tokens (sheet_id, tier, token_hash)
          values (${row.id}, 'edit', ${editTokenHash})`
        return { id: row.id }
      })
    },

    async getSheet(id) {
      const [row] = await sql<{ rev: number; doc: unknown; private: unknown }[]>`
        select rev, doc, private from sheets where id = ${id}`
      // The row was validated by parseSheet on the way in; the jsonb columns are trusted on the way out.
      return row ? { rev: row.rev, sheet: { doc: row.doc, private: row.private } as never } : null
    },

    async updateSheet(id, rev, sheet) {
      const rows = await sql`
        update sheets
        set doc = ${sql.json(sheet.doc)}, private = ${sql.json(sheet.private)}, rev = rev + 1, updated_at = now()
        where id = ${id} and rev = ${rev}
        returning id`
      return rows.length === 1
    },

    async lookupToken(hash, consume) {
      if (!consume) {
        const [row] = await sql<TokenRow[]>`
          select id, sheet_id, tier, uses_left from share_tokens
          where token_hash = ${hash} and revoked_at is null
            and (expires_at is null or expires_at > now())
            and (uses_left is null or uses_left > 0)`
        return row ? toInfo(row) : null
      }
      // One statement takes the use, so two racing requests cannot both spend the last one.
      const [spent] = await sql<TokenRow[]>`
        update share_tokens set uses_left = uses_left - 1
        where token_hash = ${hash} and revoked_at is null
          and (expires_at is null or expires_at > now())
          and uses_left is not null and uses_left > 0
        returning id, sheet_id, tier, uses_left`
      if (spent) return toInfo(spent)
      // Unlimited tokens are never decremented, so a plain select is enough.
      const [open] = await sql<TokenRow[]>`
        select id, sheet_id, tier, uses_left from share_tokens
        where token_hash = ${hash} and revoked_at is null
          and (expires_at is null or expires_at > now())
          and uses_left is null`
      return open ? toInfo(open) : null
    },

    async createToken(input) {
      const [row] = await sql<MetaRow[]>`
        insert into share_tokens (sheet_id, tier, token_hash, uses_left, expires_at, label)
        values (${input.sheetId}, ${input.tier}, ${input.hash}, ${input.usesLeft}, ${input.expiresAt}, ${input.label})
        returning id, tier, uses_left, expires_at, revoked_at, label, created_at`
      if (!row) throw new Error('insert failed')
      return toMeta(row)
    },

    async listTokens(sheetId) {
      const rows = await sql<MetaRow[]>`
        select id, tier, uses_left, expires_at, revoked_at, label, created_at
        from share_tokens where sheet_id = ${sheetId} order by created_at`
      return rows.map(toMeta)
    },

    async revokeToken(sheetId, tokenId) {
      const rows = await sql`
        update share_tokens set revoked_at = coalesce(revoked_at, now())
        where id = ${tokenId} and sheet_id = ${sheetId}
        returning id`
      return rows.length === 1
    },

    async putFile(sheetId, file, max) {
      // The count check and the insert are one statement; the bytes are bound as a parameter.
      const rows = await sql`
        insert into sheet_files (id, sheet_id, name, type, size, bytes)
        select ${file.id}, ${sheetId}, ${file.name}, ${file.type}, ${file.bytes.length}, ${file.bytes}
        where (select count(*) from sheet_files where sheet_id = ${sheetId}) < ${max}
        returning id`
      return rows.length === 1
    },

    async getFile(sheetId, fileId) {
      const [row] = await sql<{ id: string; name: string; type: AttachmentType; size: number; bytes: Buffer }[]>`
        select id, name, type, size, bytes from sheet_files where id = ${fileId} and sheet_id = ${sheetId}`
      return row ? { id: row.id, name: row.name, type: row.type, size: row.size, bytes: Buffer.from(row.bytes) } : null
    },

    async removeFile(sheetId, fileId) {
      const rows = await sql`delete from sheet_files where id = ${fileId} and sheet_id = ${sheetId} returning id`
      return rows.length === 1
    },
  }
}
