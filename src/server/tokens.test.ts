import { describe, expect, it } from 'vitest'
import { hashToken, newToken } from './tokens.js'

describe('tokens', () => {
  it('makes 22-character base64url tokens that differ each time', () => {
    const a = newToken()
    expect(a).toMatch(/^[A-Za-z0-9_-]{22}$/)
    expect(newToken()).not.toBe(a)
  })

  it('hashes to 32 bytes, deterministically, differently per token', () => {
    const a = newToken()
    const b = newToken()
    expect(hashToken(a)).toHaveLength(32)
    expect(hashToken(a).equals(hashToken(a))).toBe(true)
    expect(hashToken(a).equals(hashToken(b))).toBe(false)
  })
})
