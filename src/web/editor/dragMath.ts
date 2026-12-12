// Index maths for pointer dragging, kept free of the DOM so it can be tested.

/** The gap the pointer is in: how many row midpoints lie above it, from 0 (before the first row) to rows.length. */
export function slotAt(midpoints: readonly number[], y: number): number {
  let slot = 0
  for (const mid of midpoints) if (mid < y) slot += 1
  return slot
}

/** Where the dragged row ends up once it is lifted out of `from` and dropped into gap `slot`. */
export function targetIndex(from: number, slot: number): number {
  return slot > from ? slot - 1 : slot
}

/** The `moveRow` delta for a drop; zero means the row stays where it is. */
export function dropDelta(from: number, slot: number): number {
  return targetIndex(from, slot) - from
}

/** Vertical position of the drop line for a gap: the top of the row after it, or the bottom of the last row. */
export function boundaryY(tops: readonly number[], bottoms: readonly number[], slot: number): number {
  if (tops.length === 0) return 0
  return slot < tops.length ? (tops[slot] as number) : (bottoms[bottoms.length - 1] as number)
}
