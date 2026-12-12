import { isAllowedUrl } from '../../core/url'

/** Keeps digits and one leading plus. Returns null unless 7 to 15 digits remain. */
export function cleanPhone(phone: string): string | null {
  const trimmed = phone.trim()
  const digits = trimmed.replace(/\D/g, '')
  if (digits.length < 7 || digits.length > 15) return null
  return (trimmed.startsWith('+') ? '+' : '') + digits
}

export function telHref(phone: string): string | null {
  const clean = cleanPhone(phone)
  return clean ? `tel:${clean}` : null
}

// No body is ever added, so the Android and iOS separator difference for sms: does not arise.
export function smsHref(phone: string): string | null {
  const clean = cleanPhone(phone)
  return clean ? `sms:${clean}` : null
}

// Characters that could start a mailto: header (? & #) or break out of the attribute are refused.
const EMAIL = /^[^\s@<>"'`\\?&#%]+@[^\s@<>"'`\\?&#%]+\.[^\s@<>"'`\\?&#%]+$/

export function mailHref(email: string): string | null {
  const trimmed = email.trim()
  return EMAIL.test(trimmed) ? `mailto:${trimmed}` : null
}

export type MapLinks = { google: string; apple: string; osm: string }

/** Directions in Google and Apple Maps, and a marker in OpenStreetMap, from stored coordinates. */
export function mapLinks(lat: number, lon: number): MapLinks | null {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  const links: MapLinks = {
    google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`,
    apple: `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=d`,
    osm: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`,
  }
  // Every link we build must pass the same allowlist the core exports.
  return Object.values(links).every(isAllowedUrl) ? links : null
}
