import './Share.css'
import { useCallback, useEffect, useReducer, useRef } from 'react'
import { parseSheet } from '../../core/schema'
import { saveDraft } from '../editor'
import { SheetPage } from '../sheet/SheetPage'
import { ApiError, createApi, type Api } from './api'
import { savePublished } from './published'
import { pageTier, POLL_MS, shouldPoll, tokenFromHash, viewerReducer, type ViewerState } from './viewerState'

const defaultApi = createApi()

export function ViewerView({ state, onRetry, onEdit }: { state: ViewerState; onRetry?: () => void; onEdit?: () => void }) {
  if (state.status === 'loading') {
    return (
      <div className="sh-viewer-state" role="status">
        <p>Opening the call sheet...</p>
      </div>
    )
  }
  if (state.status === 'error') {
    return (
      <div className="sh-viewer-state">
        <p role="alert">
          {state.kind === 'not_found'
            ? 'This link is not valid any more. Ask the sender for a new one.'
            : 'The call sheet could not be reached. Try again.'}
        </p>
        {state.kind === 'unavailable' ? (
          <button type="button" className="action" onClick={onRetry}>
            Retry
          </button>
        ) : null}
      </div>
    )
  }
  return (
    <>
      <div className="sh-viewer-banner no-print">
        <span>You are viewing a shared copy</span>
        {state.paused ? (
          <span>
            Updates paused.{' '}
            <button type="button" className="action" onClick={onRetry}>
              Retry
            </button>
          </span>
        ) : null}
        {state.tier === 'edit' ? (
          <span>
            <button type="button" className="action" onClick={onEdit}>
              Edit this sheet
            </button>
            <span className="muted"> Changes are saved to the shared copy through Share, then Update the shared copy.</span>
          </span>
        ) : null}
      </div>
      <SheetPage sheet={{ doc: state.doc, private: state.private }} options={{ tier: pageTier(state.tier), hour12: true }} />
    </>
  )
}

export function ViewerPage({ id, api = defaultApi }: { id: string; api?: Api }) {
  const token = useRef(tokenFromHash(window.location.hash))
  const [state, dispatch] = useReducer(viewerReducer, token.current ? { status: 'loading' } : { status: 'error', kind: 'not_found' } as ViewerState)
  const rev = useRef<number | null>(null)
  if (state.status === 'ready') rev.current = state.rev

  const load = useCallback(
    async (poll: boolean) => {
      if (!token.current) return
      try {
        const result = await api.fetchSheet(id, token.current, poll && rev.current !== null ? { rev: rev.current } : {})
        dispatch({ type: 'result', result })
      } catch (e) {
        dispatch({ type: 'failed', kind: e instanceof ApiError ? e.kind : 'unavailable' })
      }
    },
    [api, id],
  )

  useEffect(() => {
    if (state.status === 'loading') void load(false)
  }, [state.status, load])

  const polling = shouldPoll(state, true)
  useEffect(() => {
    if (!polling) return
    let timer: ReturnType<typeof setInterval> | undefined
    const start = () => {
      stop()
      timer = setInterval(() => void load(true), POLL_MS)
    }
    const stop = () => clearInterval(timer)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void load(true)
        start()
      } else stop()
    }
    if (document.visibilityState === 'visible') start()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [polling, load])

  const retry = () => {
    dispatch({ type: 'retry' })
    if (state.status === 'ready') void load(true)
  }

  const edit = () => {
    if (state.status !== 'ready' || state.tier !== 'edit' || !token.current) return
    const parsed = parseSheet({ doc: state.doc, private: state.private })
    if (!parsed.ok) return
    saveDraft(parsed.data)
    savePublished({ id, editToken: token.current, rev: state.rev })
    window.location.assign('/?edit=1')
  }

  return <ViewerView state={state} onRetry={retry} onEdit={edit} />
}
