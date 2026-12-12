const ALLOWED_PROTOCOLS = new Set(['https:', 'tel:', 'sms:', 'mailto:'])

// The WHATWG parser lower-cases the scheme and strips embedded tabs and newlines,
// so the check runs on the parsed protocol, not on the raw string.
export function isAllowedUrl(value: string): boolean {
  try {
    return ALLOWED_PROTOCOLS.has(new URL(value).protocol)
  } catch {
    return false
  }
}
