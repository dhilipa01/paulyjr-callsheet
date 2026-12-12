import { isAllowedUrl } from '../../core/url'
import { cleanPhone } from '../sheet/links'
import { ID_PATTERN, TOKEN_PATTERN } from './published'

export type LinkKind = 'view' | 'priv' | 'edit'

/** Longer mailto: links are refused by some mail apps, so the UI asks the user to copy instead. */
export const MAX_MAILTO_LENGTH = 1800

const EMAIL = /^[^\s@<>"'`\\?&#%,;]+@[^\s@<>"'`\\?&#%,;]+\.[^\s@<>"'`\\?&#%,;]+$/

export function sheetUrl(origin: string, id: string, token: string): string | null {
  if (!ID_PATTERN.test(id) || !TOKEN_PATTERN.test(token)) return null
  try {
    const parsed = new URL(origin)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null
    return `${parsed.origin}/s/${id}#${token}`
  } catch {
    return null
  }
}

// iPhone, iPad and macOS Safari want "&body=", everything else "?body=".
export function isApple(userAgent: string): boolean {
  if (/iPhone|iPad|iPod/.test(userAgent)) return true
  return /Macintosh/.test(userAgent) && /Safari/.test(userAgent) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(userAgent)
}

const allowed = (href: string): string | null => (isAllowedUrl(href) ? href : null)

export function smsShareHref(body: string, userAgent: string): string | null {
  const separator = isApple(userAgent) ? '&' : '?'
  return allowed(`sms:${separator}body=${encodeURIComponent(body)}`)
}

// Several recipients in one text link are not reliable on every phone: some apps open a group
// thread, some keep only the first number. The UI says so and offers copying as the fallback.
export function smsToHref(phones: string[], body: string, userAgent: string): string | null {
  const clean = phones.map(cleanPhone)
  if (clean.length === 0 || clean.some((p) => p === null)) return null
  const separator = isApple(userAgent) ? '&' : '?'
  return allowed(`sms:${clean.join(',')}${separator}body=${encodeURIComponent(body)}`)
}

export function emailHref(parts: { to?: string[]; bcc?: string[]; subject: string; body: string }): string | null {
  const to = parts.to ?? []
  const bcc = parts.bcc ?? []
  if ([...to, ...bcc].some((a) => !EMAIL.test(a.trim()))) return null
  const list = (addresses: string[]) => addresses.map((a) => encodeURIComponent(a.trim())).join(',')
  // A line break in a subject could add a header in a careless mail client, so it becomes a space.
  const subject = parts.subject.replace(/[\r\n]+/g, ' ').trim()
  const query = [
    bcc.length > 0 ? `bcc=${list(bcc)}` : '',
    `subject=${encodeURIComponent(subject)}`,
    `body=${encodeURIComponent(parts.body)}`,
  ].filter(Boolean)
  const href = `mailto:${list(to)}?${query.join('&')}`
  return href.length > MAX_MAILTO_LENGTH ? null : allowed(href)
}

export function whatsappHref(text: string): string | null {
  if (!text.trim()) return null
  return allowed(`https://wa.me/?text=${encodeURIComponent(text)}`)
}

const SUFFIX: Record<LinkKind, string> = {
  view: '',
  priv: ' This link includes phone numbers and emails: please do not forward it.',
  edit: ' This link lets you change the sheet.',
}

export function messageText(parts: { title: string; dateLong: string; generalCallText: string; url: string; kind: LinkKind }): string {
  return `Call sheet: ${parts.title}, ${parts.dateLong}, general call ${parts.generalCallText}. Open: ${parts.url}${SUFFIX[parts.kind]}`
}
