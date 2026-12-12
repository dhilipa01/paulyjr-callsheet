import { describe, expect, it } from 'vitest'
import {
  MAX_ATTACHMENT_BYTES,
  checkAttachment,
  formatBytes,
  sanitiseFileName,
  sniffAttachmentType,
} from './attachments.js'

const bytes = (...head: number[]) => Uint8Array.from([...head, 0, 0, 0, 0, 0, 0, 0, 0])

describe('sniffAttachmentType', () => {
  it('reads the type from the magic bytes', () => {
    expect(sniffAttachmentType(bytes(0x25, 0x50, 0x44, 0x46, 0x2d))).toBe('application/pdf')
    expect(sniffAttachmentType(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe('image/png')
    expect(sniffAttachmentType(bytes(0xff, 0xd8, 0xff, 0xe0))).toBe('image/jpeg')
  })

  it('rejects anything else, including markup that claims to be an image', () => {
    expect(sniffAttachmentType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull()
    expect(sniffAttachmentType(new TextEncoder().encode('<html><script>1</script>'))).toBeNull()
    expect(sniffAttachmentType(new Uint8Array(0))).toBeNull()
    expect(sniffAttachmentType(bytes(0x89, 0x50))).toBeNull()
  })
})

describe('checkAttachment', () => {
  it('applies the size cap and the empty check', () => {
    expect(checkAttachment(new Uint8Array(0))).toEqual({ ok: false, reason: 'empty' })
    const big = new Uint8Array(MAX_ATTACHMENT_BYTES + 1)
    big.set([0xff, 0xd8, 0xff])
    expect(checkAttachment(big)).toEqual({ ok: false, reason: 'too_large' })
    expect(checkAttachment(bytes(0xff, 0xd8, 0xff))).toEqual({ ok: true, type: 'image/jpeg' })
    expect(checkAttachment(bytes(1, 2, 3))).toEqual({ ok: false, reason: 'type' })
  })
})

describe('sanitiseFileName', () => {
  it('drops path parts and unsafe characters', () => {
    expect(sanitiseFileName('../../etc/passwd', 'application/pdf')).toBe('passwd.pdf')
    expect(sanitiseFileName('C:\\temp\\map "final".png', 'image/png')).toBe('map _final_.png')
    expect(sanitiseFileName('a\r\nb<script>.pdf', 'application/pdf')).toBe('a_b_script_.pdf')
  })

  it('forces the extension to match the validated type', () => {
    expect(sanitiseFileName('plan.exe', 'application/pdf')).toBe('plan.pdf')
    expect(sanitiseFileName('photo', 'image/jpeg')).toBe('photo.jpg')
    expect(sanitiseFileName('', 'image/png')).toBe('attachment.png')
    expect(sanitiseFileName('...', 'image/png')).toBe('attachment.png')
  })

  it('caps the length', () => {
    expect(sanitiseFileName(`${'x'.repeat(300)}.pdf`, 'application/pdf').length).toBeLessThanOrEqual(84)
  })
})

describe('formatBytes', () => {
  it('uses B, KB and MB', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(2048)).toBe('2 KB')
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB')
  })
})
