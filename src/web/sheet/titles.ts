import type { Doc } from '../../core/schema'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

// Formatted by hand so the text is identical in every locale and time zone.
function shortDate(iso: string): string {
  const [year, month, day] = iso.split('-')
  const name = MONTHS[Number(month) - 1]
  if (!year || !name || !day) return iso
  return `${Number(day)} ${name} ${year}`
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/** "Mon 16 Mar 2026". The weekday is worked out in UTC so it never depends on the viewer's time zone. */
export function longDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number)
  const name = month ? MONTHS[month - 1] : undefined
  if (!year || !day || !name) return iso
  const weekday = WEEKDAYS[new Date(Date.UTC(year, (month ?? 1) - 1, day)).getUTCDay()]
  return weekday ? `${weekday} ${day} ${name} ${year}` : shortDate(iso)
}

export function sheetTitle(doc: Pick<Doc, 'title' | 'dayNo' | 'dayTotal' | 'date'>): string {
  return `${doc.title} · Day ${doc.dayNo} of ${doc.dayTotal} · ${shortDate(doc.date)}`
}
