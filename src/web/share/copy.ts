// Copies with the clipboard API. When it is missing or refused, the field is selected so the
// person can copy by hand, and false tells the caller to say so.
export async function copyText(text: string, field?: HTMLInputElement | HTMLTextAreaElement | null): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    field?.focus()
    field?.select()
    return false
  }
}

export function userAgent(): string {
  try {
    return navigator.userAgent
  } catch {
    return ''
  }
}
