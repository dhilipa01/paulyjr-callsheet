import type { Sheet } from '../../core/schema'
import type { TokenMeta } from './api'

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`
  }
  return JSON.stringify(value) ?? 'null'
}

// The database may reorder keys, so sheets are compared by content, not by their JSON text.
export function sameSheet(a: Sheet, b: Sheet): boolean {
  return canonical(a) === canonical(b)
}

export type TokenStatus = 'active' | 'revoked' | 'expired' | 'used up'

export function tokenStatus(meta: TokenMeta, now: number): TokenStatus {
  if (meta.revokedAt) return 'revoked'
  if (meta.expiresAt && Date.parse(meta.expiresAt) <= now) return 'expired'
  if (meta.usesLeft !== null && meta.usesLeft <= 0) return 'used up'
  return 'active'
}

export const EXPIRY_OPTIONS = [
  { value: 'never', label: 'Never', hours: undefined },
  { value: '1', label: '1 day', hours: 24 },
  { value: '7', label: '7 days', hours: 168 },
  { value: '30', label: '30 days', hours: 720 },
] as const

export function expiryHours(value: string): number | undefined {
  return EXPIRY_OPTIONS.find((o) => o.value === value)?.hours
}

export function describeExpiry(expiresAt: string | null): string {
  if (!expiresAt) return 'No expiry'
  const date = expiresAt.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? `Expires ${date}` : 'Has an expiry'
}

export const TIER_NAMES = { view: 'View', priv: 'Privileged', edit: 'Edit' } as const

export type Recipient = { id: string; name: string; position: string; dept: string; email: string | null; phone: string | null }
export type RecipientGroup = { dept: string; people: Recipient[] }

export function listRecipients(sheet: Sheet): RecipientGroup[] {
  const contact = (id: string) => sheet.private[id]
  const groups = new Map<string, Recipient[]>()
  const add = (dept: string, person: Recipient) => groups.set(dept, [...(groups.get(dept) ?? []), person])
  for (const t of sheet.doc.talent) {
    add('Talent', { id: t.id, name: t.name, position: t.character, dept: 'Talent', email: contact(t.id)?.email ?? null, phone: contact(t.id)?.phone ?? null })
  }
  for (const c of sheet.doc.crew) {
    add(c.dept, { id: c.id, name: c.name, position: c.position, dept: c.dept, email: contact(c.id)?.email ?? null, phone: contact(c.id)?.phone ?? null })
  }
  return [...groups].map(([dept, people]) => ({ dept, people }))
}

export function filterRecipients(groups: RecipientGroup[], query: string): RecipientGroup[] {
  const q = query.trim().toLowerCase()
  if (!q) return groups
  return groups
    .map((g) => ({
      dept: g.dept,
      people: g.people.filter((p) => [p.name, p.position, p.dept].some((s) => s.toLowerCase().includes(q))),
    }))
    .filter((g) => g.people.length > 0)
}
