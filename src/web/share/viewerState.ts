import type { Doc, Private } from '../../core/schema'
import type { ApiError, FetchResult, TokenTier } from './api'

export const POLL_MS = 20_000

export type ViewerState =
  | { status: 'loading' }
  | { status: 'ready'; tier: TokenTier; rev: number; doc: Doc; private: Private; paused: boolean }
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
        paused: false,
      }
    case 'failed':
      // A failed poll keeps the sheet on screen and pauses updates until retry; a not-found replaces it.
      if (event.kind === 'not_found') return { status: 'error', kind: 'not_found' }
      return state.status === 'ready' ? { ...state, paused: true } : { status: 'error', kind: 'unavailable' }
    case 'retry':
      return state.status === 'ready' ? { ...state, paused: false } : { status: 'loading' }
  }
}

export const pageTier = (tier: TokenTier): 'view' | 'priv' => (tier === 'view' ? 'view' : 'priv')

/** Polling runs only while the tab is visible and nothing has failed. */
export function shouldPoll(state: ViewerState, visible: boolean): boolean {
  return visible && state.status === 'ready' && !state.paused
}
