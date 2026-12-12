import { describe, expect, it } from 'vitest'
import { emailHref, isApple, messageText, MAX_MAILTO_LENGTH, sheetUrl, smsShareHref, smsToHref, whatsappHref } from './messages'

const IOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1'
const MAC_SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.0 Safari/605.1.15'
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120.0 Safari/537.36'
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36'
const TOKEN = 'abcdefghijklmnopqrstuv'

describe('sheetUrl', () => {
  it('builds the link with the token in the fragment', () => {
    expect(sheetUrl('https://x.example', 'abc', TOKEN)).toBe(`https://x.example/s/abc#${TOKEN}`)
  })
  it('refuses bad ids, tokens and origins', () => {
    expect(sheetUrl('https://x.example', 'a/b', TOKEN)).toBeNull()
    expect(sheetUrl('https://x.example', 'abc', 'short')).toBeNull()
    expect(sheetUrl('https://x.example', 'abc', `${TOKEN}#x`)).toBeNull()
    expect(sheetUrl('javascript:alert(1)', 'abc', TOKEN)).toBeNull()
    expect(sheetUrl('not a url', 'abc', TOKEN)).toBeNull()
  })
})

describe('sms', () => {
  const body = 'Hi & bye? #1 café\nline two'
  it('uses & on Apple devices and ? elsewhere', () => {
    expect(isApple(IOS)).toBe(true)
    expect(isApple(MAC_SAFARI)).toBe(true)
    expect(isApple(MAC_CHROME)).toBe(false)
    expect(isApple(ANDROID)).toBe(false)
    expect(smsShareHref(body, IOS)).toMatch(/^sms:&body=/)
    expect(smsShareHref(body, ANDROID)).toMatch(/^sms:\?body=/)
  })
  it('encodes every special character in the body', () => {
    const href = smsShareHref(body, ANDROID) ?? ''
    expect(href).toBe(`sms:?body=${encodeURIComponent(body)}`)
    expect(href).toContain('%26')
    expect(href).toContain('%3F')
    expect(href).toContain('%23')
    expect(href).toContain('%20')
    expect(href).toContain('%0A')
    expect(href).toContain('caf%C3%A9')
    expect(href.slice('sms:?body='.length)).not.toMatch(/[&?# \n]/)
  })
  it('lists several recipients, cleaned', () => {
    expect(smsToHref(['+44 7700 900123', '(555) 123-4567'], 'a b', ANDROID)).toBe('sms:+447700900123,5551234567?body=a%20b')
    expect(smsToHref(['+44 7700 900123'], 'a', IOS)).toBe('sms:+447700900123&body=a')
  })
  it('returns null for none or invalid phones', () => {
    expect(smsToHref([], 'a', IOS)).toBeNull()
    expect(smsToHref(['12'], 'a', IOS)).toBeNull()
    expect(smsToHref(['555 123 4567;rm'], 'a', IOS)).toBe('sms:5551234567&body=a')
  })
})

describe('emailHref', () => {
  it('encodes every part', () => {
    const href = emailHref({ to: ['a@x.com'], bcc: ['b@x.com', 'c@x.com'], subject: 'Hi & you?', body: 'Line\nTwo #1' })
    expect(href).toBe('mailto:a%40x.com?bcc=b%40x.com,c%40x.com&subject=Hi%20%26%20you%3F&body=Line%0ATwo%20%231')
  })
  it('works with no recipients', () => {
    expect(emailHref({ subject: 's', body: 'b' })).toBe('mailto:?subject=s&body=b')
  })
  it('turns line breaks in the subject into a space', () => {
    const href = emailHref({ subject: 'Hi\r\nBcc: evil@x.com', body: 'b' }) ?? ''
    expect(href).not.toContain('%0D')
    expect(href).not.toContain('%0A')
    expect(href).toContain('subject=Hi%20Bcc%3A%20evil%40x.com')
  })
  it('refuses addresses that could add headers', () => {
    expect(emailHref({ bcc: ['a@x.com?cc=evil@x.com'], subject: 's', body: 'b' })).toBeNull()
    expect(emailHref({ to: ['a@x.com,b@x.com'], subject: 's', body: 'b' })).toBeNull()
    expect(emailHref({ to: ['nope'], subject: 's', body: 'b' })).toBeNull()
  })
  it('returns null when the link is too long', () => {
    const many = Array.from({ length: 200 }, (_, i) => `person${i}@example.com`)
    expect(emailHref({ bcc: many, subject: 's', body: 'b' })).toBeNull()
    expect(emailHref({ subject: 's', body: 'x'.repeat(MAX_MAILTO_LENGTH) })).toBeNull()
  })
})

describe('whatsappHref and messageText', () => {
  it('encodes the text', () => {
    expect(whatsappHref('a & b')).toBe('https://wa.me/?text=a%20%26%20b')
    expect(whatsappHref('  ')).toBeNull()
  })
  it('writes the plain message', () => {
    const base = { title: 'Bethlehem Kudumba Unit', dateLong: 'Mon 16 Mar 2026', generalCallText: '8:00 AM', url: 'https://x.example/s/a#b' }
    expect(messageText({ ...base, kind: 'view' })).toBe(
      'Call sheet: Bethlehem Kudumba Unit, Mon 16 Mar 2026, general call 8:00 AM. Open: https://x.example/s/a#b',
    )
    expect(messageText({ ...base, kind: 'priv' })).toContain('do not forward')
  })
})
