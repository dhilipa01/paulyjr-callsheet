import { describe, expect, it } from 'vitest'
import { isAllowedUrl } from './url.js'

describe('isAllowedUrl', () => {
  it.each([
    'https://example.com',
    'tel:+919000000001',
    'sms:+919000000001?body=hi',
    'mailto:a@mock.test',
    'HTTPS://EXAMPLE.COM',
  ])('allows %j', (value) => {
    expect(isAllowedUrl(value)).toBe(true)
  })

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    'java\nscript:alert(1)',
    'java\tscript:alert(1)',
    '  javascript:alert(1)',
    'data:text/html;base64,AAAA',
    'vbscript:x',
    'file:///etc/passwd',
    'http://example.com',
    '/relative',
    '',
    'not a url',
    'blob:https://example.com/x',
  ])('rejects %j', (value) => {
    expect(isAllowedUrl(value)).toBe(false)
  })
})
