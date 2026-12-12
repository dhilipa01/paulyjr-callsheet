import { isAllowedUrl } from "../../core/url";

/** Keeps digits and one leading plus. Returns null unless 7 to 15 digits remain. */
export function cleanPhone(phone: string): string | null {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return null;
  return (trimmed.startsWith("+") ? "+" : "") + digits;
}

export function telHref(phone: string): string | null {
  const clean = cleanPhone(phone);
  return clean ? `tel:${clean}` : null;
}

// No body is ever added, so the Android and iOS separator difference for sms: does not arise.
export function smsHref(phone: string): string | null {
  const clean = cleanPhone(phone);
  return clean ? `sms:${clean}` : null;
}

// Characters that could start a mailto: header (? & #) or break out of the attribute are refused.
const EMAIL = /^[^\s@<>"'`\\?&#%]+@[^\s@<>"'`\\?&#%]+\.[^\s@<>"'`\\?&#%]+$/;

export function mailHref(email: string): string | null {
  const trimmed = email.trim();
  return EMAIL.test(trimmed) ? `mailto:${trimmed}` : null;
}

export type MapsProvider = "apple" | "google";

const NOT_SAFARI =
  /Chrome|Chromium|CriOS|FxiOS|EdgiOS|Edg|OPR|OPiOS|Android|SamsungBrowser/;

/** Other browsers on Apple devices and Chromium browsers all say Safari/ too, so they are ruled out by name. */
export function isSafari(userAgent: string): boolean {
  return userAgent.includes("Safari/") && !NOT_SAFARI.test(userAgent);
}

/** One directions link for the viewer's browser, from stored coordinates: Apple Maps in Safari, otherwise Google Maps. */
export function directionsLink(
  lat: number,
  lon: number,
  userAgent: string,
): { provider: MapsProvider; href: string } | null {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    Math.abs(lat) > 90 ||
    Math.abs(lon) > 180
  )
    return null;
  const apple = isSafari(userAgent);
  const href = apple
    ? `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=d`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}`;
  return isAllowedUrl(href)
    ? { provider: apple ? "apple" : "google", href }
    : null;
}
