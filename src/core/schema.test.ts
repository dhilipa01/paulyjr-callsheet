import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { parseSheet, sheetSchema } from './schema.js'

// The tests mutate arbitrary paths of a parsed fixture, so the fixture is deliberately loosely typed.
/* eslint-disable @typescript-eslint/no-explicit-any */
const seed = JSON.parse(readFileSync(new URL('../../examples/seed.json', import.meta.url), 'utf8')) as {
  sheet: Record<string, any>
}

const variant = (mutate: (sheet: Record<string, any>) => void): unknown => {
  const copy = structuredClone(seed.sheet)
  mutate(copy)
  return copy
}

// Asserts rejection, that an issue sits at `path`, and that the value never leaks.
const expectRejected = (input: unknown, path: string, leaked?: string) => {
  const result = parseSheet(input)
  expect(result.ok).toBe(false)
  if (result.ok) return
  expect(result.issues.map((i) => i.path)).toContain(path)
  if (leaked !== undefined) expect(JSON.stringify(result.issues)).not.toContain(leaked)
}

describe('sheet schema', () => {
  it('accepts the seed sheet', () => {
    expect(sheetSchema.safeParse(seed.sheet).success).toBe(true)
    expect(parseSheet(seed.sheet).ok).toBe(true)
  })

  it('rejects a call of 2880 minutes', () => {
    expectRejected(variant((s) => (s.doc.generalCall.m = 2880)), 'doc.generalCall.m')
  })

  it('rejects an unknown key on doc', () => {
    expectRejected(variant((s) => (s.doc.smuggled = 'secret-payload')), 'doc', 'secret-payload')
  })

  it('rejects an impossible calendar date', () => {
    expectRejected(variant((s) => (s.doc.date = '2026-02-30')), 'doc.date', '2026-02-30')
  })

  it('rejects duplicate scene ids', () => {
    expectRejected(variant((s) => (s.doc.scenes[1].id = s.doc.scenes[0].id)), 'doc.scenes.1.id')
  })

  it('rejects a castId that is not a talent id', () => {
    expectRejected(variant((s) => (s.doc.scenes[1].castIds = ['t-ghost'])), 'doc.scenes.1.castIds.0', 't-ghost')
  })

  it('rejects a locationId that does not exist', () => {
    expectRejected(variant((s) => (s.doc.scenes[1].locationId = 'nowhere')), 'doc.scenes.1.locationId', 'nowhere')
  })

  it('rejects a private key that is not a person', () => {
    expectRejected(
      variant((s) => (s.private['stranger'] = { phone: '+91 90000 99999' })),
      'private.stranger',
      '90000 99999',
    )
  })

  it('rejects an invalid email', () => {
    expectRejected(variant((s) => (s.private['t-justin'].email = 'not-an-email')), 'private.t-justin.email', 'not-an-email')
  })

  it('rejects an invalid phone number', () => {
    expectRejected(variant((s) => (s.private['t-justin'].phone = 'call me!')), 'private.t-justin.phone', 'call me')
  })

  it('rejects dayNo greater than dayTotal', () => {
    expectRejected(variant((s) => (s.doc.dayNo = 3)), 'doc.dayNo')
  })

  it('rejects a title over 120 characters', () => {
    const long = 'x'.repeat(121)
    expectRejected(variant((s) => (s.doc.title = long)), 'doc.title', long)
  })

  it('accepts and validates special instructions', () => {
    expect(parseSheet(variant((s) => (s.doc.hidden = ['instructions']))).ok).toBe(true)
    expectRejected(variant((s) => (s.doc.instructions[0].notes = 'x'.repeat(501))), 'doc.instructions.0.notes')
    expectRejected(variant((s) => (s.doc.instructions[0].dept = '')), 'doc.instructions.0.dept')
    expectRejected(variant((s) => (s.doc.instructions[1].id = 'i1')), 'doc.instructions.1.id')
    expectRejected(variant((s) => (s.doc.instructions[0].extra = 1)), 'doc.instructions.0')
    expectRejected(
      variant((s) => {
        s.doc.instructions = Array.from({ length: 41 }, (_, n) => ({ id: `n${n}`, dept: 'D', notes: 'N' }))
      }),
      'doc.instructions',
    )
    expectRejected(variant((s) => delete s.doc.instructions), 'doc.instructions')
  })

  it('rejects duplicate hidden entries', () => {
    expectRejected(variant((s) => (s.doc.hidden = ['crew', 'crew'])), 'doc.hidden.1')
  })

  it('rejects a person id shared by talent and crew', () => {
    expectRejected(variant((s) => (s.doc.crew[0].id = 't-justin')), 'doc.crew.0.id')
  })

  it('rejects an id with unsafe characters', () => {
    expectRejected(variant((s) => (s.doc.scenes[0].id = 'a b<')), 'doc.scenes.0.id', 'a b<')
  })
})
