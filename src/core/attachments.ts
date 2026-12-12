// Shared by the server (authoritative) and the editor (early feedback). Pure: no Node or DOM APIs.

export const MAX_ATTACHMENT_BYTES = 2 * 1024 * 1024
export const MAX_ATTACHMENTS = 8

export const ATTACHMENT_TYPES = ['application/pdf', 'image/png', 'image/jpeg'] as const
export type AttachmentType = (typeof ATTACHMENT_TYPES)[number]

const EXTENSION: Record<AttachmentType, string> = {
  'application/pdf': 'pdf',
  'image/png': 'png',
  'image/jpeg': 'jpg',
}

const startsWith = (bytes: Uint8Array, magic: readonly number[]): boolean =>
  bytes.length >= magic.length && magic.every((b, i) => bytes[i] === b)

const PDF = [0x25, 0x50, 0x44, 0x46, 0x2d] // %PDF-
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const JPEG = [0xff, 0xd8, 0xff]

/** The type is read from the leading bytes only. A file name or a declared content type is never trusted. */
export function sniffAttachmentType(bytes: Uint8Array): AttachmentType | null {
  if (startsWith(bytes, PDF)) return 'application/pdf'
  if (startsWith(bytes, PNG)) return 'image/png'
  if (startsWith(bytes, JPEG)) return 'image/jpeg'
  return null
}

export const attachmentExtension = (type: AttachmentType): string => EXTENSION[type]

/** ASCII-only, no path parts, and an extension that matches the validated type. */
export function sanitiseFileName(raw: string, type: AttachmentType): string {
  const base = raw.split(/[\\/]/).pop() ?? ''
  const cleaned = base
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9 ._()-]+/g, '_')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+/, '')
    .trim()
  const dot = cleaned.lastIndexOf('.')
  const stem = (dot > 0 ? cleaned.slice(0, dot) : cleaned).replace(/[ .]+$/, '').slice(0, 80)
  return `${stem || 'attachment'}.${EXTENSION[type]}`
}

export type AttachmentCheck =
  | { ok: true; type: AttachmentType }
  | { ok: false; reason: 'empty' | 'too_large' | 'type' }

export function checkAttachment(bytes: Uint8Array): AttachmentCheck {
  if (bytes.length === 0) return { ok: false, reason: 'empty' }
  if (bytes.length > MAX_ATTACHMENT_BYTES) return { ok: false, reason: 'too_large' }
  const type = sniffAttachmentType(bytes)
  return type ? { ok: true, type } : { ok: false, reason: 'type' }
}

export function formatBytes(size: number): string {
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}
