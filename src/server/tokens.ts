import { createHash, randomBytes } from 'node:crypto'

/** 128 random bits as base64url (22 characters). Never log the result. */
export function newToken(): string {
  return randomBytes(16).toString('base64url')
}

/** SHA-256 of the token, 32 bytes. Only this is ever stored. */
export function hashToken(token: string): Buffer {
  return createHash('sha256').update(token, 'utf8').digest()
}
