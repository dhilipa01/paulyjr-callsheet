/**
 * Serialises calls so that starts are at least `gapMs` apart. One instance is one queue, so the
 * public geocoder's one-request-a-second rule holds for everything this process sends. `maxQueue`
 * refuses extra callers instead of letting a request wait for ever.
 */
export function createThrottle(
  gapMs: number,
  maxQueue = 5,
  now: () => number = Date.now,
  sleep: (ms: number) => Promise<void> = (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
) {
  let nextFree = 0
  let waiting = 0
  return {
    /** Resolves when the caller may go; false when the queue is full. */
    async wait(): Promise<boolean> {
      if (waiting >= maxQueue) return false
      const start = Math.max(now(), nextFree)
      nextFree = start + gapMs
      const delay = start - now()
      if (delay > 0) {
        waiting += 1
        try {
          await sleep(delay)
        } finally {
          waiting -= 1
        }
      }
      return true
    },
  }
}
