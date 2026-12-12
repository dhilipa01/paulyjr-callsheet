import type { Doc, Private } from '../../core/schema'
import type { ApiError, FetchResult, TokenTier } from './api'

export const POLL_MS = 5_000
export const MAX_BACKOFF_MS = 60_000

export type ViewerState =
  | { status: 'loading' }
  | { status: 'ready'; tier: TokenTier; rev: number; doc: Doc; private: Private }
  | { status: 'error'; kind: 'not_found' | 'unavailable' }

export type ViewerEvent =
  | { type: 'result'; result: FetchResult }
  | { type: 'failed'; kind: ApiError['kind'] }
  | { type: 'retry' }

// Only base64url characters, at most 64: anything else is treated as no token.
export function tokenFromHash(hash: string): string | null {
  const token = hash.replace(/^#/, '')
  return /^[A-Za-z0-9_-]{1,64}$/.test(token) ? token : null
}

export function viewerReducer(state: ViewerState, event: ViewerEvent): ViewerState {
  switch (event.type) {
    case 'result':
      if (event.result.status === 'unchanged') return state
      return {
        status: 'ready',
        tier: event.result.tier,
        rev: event.result.rev,
        doc: event.result.doc,
        // A view link never shows contacts, even if a body carried them.
        private: event.result.tier === 'view' ? {} : (event.result.private ?? {}),
      }
    case 'failed':
      // A failed poll keeps the sheet on screen (the connection state backs off and retries); a not-found replaces it.
      if (event.kind === 'not_found') return { status: 'error', kind: 'not_found' }
      return state.status === 'ready' ? state : { status: 'error', kind: 'unavailable' }
    case 'retry':
      return state.status === 'ready' ? state : { status: 'loading' }
  }
}

export const pageTier = (tier: TokenTier): 'view' | 'priv' => (tier === 'view' ? 'view' : 'priv')

/** Polling runs only while the tab is visible and the sheet is on screen. */
export function shouldPoll(state: ViewerState, visible: boolean): boolean {
  return visible && state.status === 'ready'
}

/** Delay before the next poll: the base interval, doubling with each failure in a row, capped. */
export function pollDelay(failures: number): number {
  return Math.min(POLL_MS * 2 ** Math.max(0, Math.min(failures, 10)), MAX_BACKOFF_MS)
}

export type Connection = { failures: number; lastOkAt: number | null }

export const initialConnection: Connection = { failures: 0, lastOkAt: null }

/** Any answer from the server, including a 304, counts as a good check. */
export function connectionReducer(c: Connection, event: { type: 'ok' | 'fail'; at: number }): Connection {
  return event.type === 'ok' ? { failures: 0, lastOkAt: event.at } : { ...c, failures: c.failures + 1 }
}

export type LiveStatus = { offline: boolean; text: string }

export function liveStatus(c: Connection, now: number, online = true): LiveStatus {
  const seconds = c.lastOkAt === null ? null : Math.max(0, Math.floor((now - c.lastOkAt) / 1000))
  const ago =
    seconds === null ? null : seconds < 10 ? 'just now' : seconds < 60 ? `${seconds} s ago` : `${Math.floor(seconds / 60)} min ago`
  if (!online || c.failures > 0) return { offline: true, text: ago ? `Offline, last updated ${ago}` : 'Offline' }
  return { offline: false, text: ago ? `Updated ${ago}` : 'Updating' }
}
