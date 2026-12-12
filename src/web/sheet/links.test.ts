import { describe, expect, it } from 'vitest'
import { isAllowedUrl } from '../../core/url'
import { cleanPhone, mailHref, mapLinks, smsHref, telHref } from './links'

describe('phone links', () => {
  it('keeps digits and a leading plus', () => {
    expect(cleanPhone('+91 90000 00001')).toBe('+919000000001')
    expect(cleanPhone('(0484) 123-4567')).toBe('04841234567')
  })

  it('refuses numbers that are too short, too long or not numbers', () => {
    for (const bad of ['', 'abc', '123', '+', '1234567890123456']) expect(cleanPhone(bad)).toBeNull()
  })

  it('builds tel: and sms: links without a body', () => {
    expect(telHref('+91 90000 00001')).toBe('tel:+919000000001')
    expect(smsHref('+91 90000 00001')).toBe('sms:+919000000001')
    expect(telHref('nope')).toBeNull()
  })

  it('never lets markup or extra parts through', () => {
    expect(telHref('+91900000000"><script>')).toBe('tel:+91900000000')
  })

  it('produces links the core allowlist accepts', () => {
    expect(isAllowedUrl(telHref('+91 90000 00001') ?? '')).toBe(true)
    expect(isAllowedUrl(smsHref('+91 90000 00001') ?? '')).toBe(true)
  })
})

describe('mailHref', () => {
  it('accepts a plain address', () => {
    expect(mailHref('justin@mock.test')).toBe('mailto:justin@mock.test')
    expect(isAllowedUrl(mailHref('justin@mock.test') ?? '')).toBe(true)
  })

  it('refuses anything that could add mail headers or break out', () => {
    for (const bad of ['a@b.c?bcc=x@y.z', 'a@b.c&cc=x@y.z', 'a b@c.d', '<x>@y.z', 'a@b', '', 'a@b.c#frag', 'a"@b.c']) {
      expect(mailHref(bad)).toBeNull()
    }
  })
})

describe('mapLinks', () => {
  it('builds three https links for the sample coordinates', () => {
    const links = mapLinks(10.2262, 76.3698)
    expect(links).not.toBeNull()
    expect(links?.google).toContain('destination=10.2262,76.3698')
    expect(links?.apple).toContain('daddr=10.2262,76.3698')
    expect(links?.osm).toContain('mlat=10.2262&mlon=76.3698')
    for (const url of Object.values(links ?? {})) expect(isAllowedUrl(url)).toBe(true)
  })

  it('refuses coordinates that are not real', () => {
    expect(mapLinks(91, 0)).toBeNull()
    expect(mapLinks(0, 181)).toBeNull()
    expect(mapLinks(Number.NaN, 0)).toBeNull()
  })
})
