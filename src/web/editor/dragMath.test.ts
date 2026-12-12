import { describe, expect, it } from 'vitest'
import { boundaryY, dropDelta, slotAt, targetIndex } from './dragMath'

const mids = [10, 30, 50, 70]

describe('slotAt', () => {
  it('counts the midpoints above the pointer', () => {
    expect(slotAt(mids, -5)).toBe(0)
    expect(slotAt(mids, 10)).toBe(0)
    expect(slotAt(mids, 11)).toBe(1)
    expect(slotAt(mids, 55)).toBe(3)
    expect(slotAt(mids, 500)).toBe(4)
    expect(slotAt([], 5)).toBe(0)
  })
})

describe('targetIndex and dropDelta', () => {
  it('leaves the row where it is when dropped in either gap next to it', () => {
    expect(dropDelta(2, 2)).toBe(0)
    expect(dropDelta(2, 3)).toBe(0)
  })
  it('moves up and down', () => {
    expect(targetIndex(3, 0)).toBe(0)
    expect(dropDelta(3, 0)).toBe(-3)
    expect(dropDelta(0, 4)).toBe(3)
    expect(dropDelta(1, 3)).toBe(1)
    expect(dropDelta(2, 1)).toBe(-1)
  })
  it('matches what moveRow does', () => {
    const rows = ['a', 'b', 'c', 'd']
    for (let from = 0; from < rows.length; from += 1) {
      for (let slot = 0; slot <= rows.length; slot += 1) {
        const expected = rows.filter((_, i) => i !== from)
        expected.splice(targetIndex(from, slot), 0, rows[from] as string)
        const moved = [...rows]
        const [item] = moved.splice(from, 1)
        moved.splice(from + dropDelta(from, slot), 0, item as string)
        expect(moved).toEqual(expected)
      }
    }
  })
})

describe('boundaryY', () => {
  it('uses the row top, or the last bottom after the end', () => {
    expect(boundaryY([0, 20, 40], [18, 38, 58], 1)).toBe(20)
    expect(boundaryY([0, 20, 40], [18, 38, 58], 3)).toBe(58)
    expect(boundaryY([], [], 0)).toBe(0)
  })
})
