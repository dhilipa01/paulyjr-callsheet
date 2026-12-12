import './Share.css'
import { memo, useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from 'react'
import { parseSheet, type Doc, type Private } from '../../core/schema'
import { saveDraft } from '../editor'
import { FileSourceProvider } from '../sheet/Attachments'
import { SheetPage } from '../sheet/SheetPage'
import { ApiError, createApi, type Api } from './api'
import { savePublished } from './published'
import {
  connectionReducer,
  initialConnection,
  liveStatus,
  pageTier,
  pollDelay,
  shouldPoll,
  tokenFromHash,
  viewerReducer,
  type Connection,
  type ViewerState,
} from './viewerState'

const defaultApi = createApi()

// Memoised so a poll that changes nothing never re-renders the sheet: scroll, focus and open dialogs stay put.
const ViewerSheet = memo(function ViewerSheet({ doc, priv, tier }: { doc: Doc; priv: Private; tier: 'view' | 'priv' }) {
  const sheet = useMemo(() => ({ doc, private: priv }), [doc, priv])
  const options = useMemo(() => ({ tier, hour12: true }), [tier])
  return <SheetPage sheet={sheet} options={options} />
})

// Re-reads the clock itself, so the label ageing never re-renders the sheet.
export function LiveBadge({ connection }: { connection: Connection }) {
  const [now, setNow] = useState(() => Date.now())
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 5_000)
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      clearInterval(tick)
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  const { offline, text } = liveStatus(connection, now, online)
  return (
    <span className="muted" role={offline ? 'status' : undefined}>
      {text}
    </span>
  )
}

export function ViewerView({
  state,
  onRetry,
  onEdit,
  live,
}: {
  state: ViewerState
  onRetry?: () => void
  onEdit?: () => void
  live?: ReactNode
}) {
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
        {live}
        {state.tier === 'edit' ? (
          <span>
            <button type="button" className="action" onClick={onEdit}>
              Edit this sheet
            </button>
            <span className="muted"> Changes are saved to the shared copy through Share, then Update the shared copy.</span>
          </span>
        ) : null}
      </div>
      <ViewerSheet doc={state.doc} priv={state.private} tier={pageTier(state.tier)} />
    </>
  )
}

export function ViewerPage({ id, api = defaultApi }: { id: string; api?: Api }) {
  const token = useRef(tokenFromHash(window.location.hash))
  const [state, dispatch] = useReducer(viewerReducer, token.current ? { status: 'loading' } : { status: 'error', kind: 'not_found' } as ViewerState)
  const rev = useRef<number | null>(null)
  if (state.status === 'ready') rev.current = state.rev
  const [connection, connect] = useReducer(connectionReducer, initialConnection)

  // Resolves true when the server answered (a 304 counts), false on a failure.
  const load = useCallback(
    async (poll: boolean): Promise<boolean> => {
      if (!token.current) return false
      try {
        const result = await api.fetchSheet(id, token.current, poll && rev.current !== null ? { rev: rev.current } : {})
        dispatch({ type: 'result', result })
        connect({ type: 'ok', at: Date.now() })
        return true
      } catch (e) {
        dispatch({ type: 'failed', kind: e instanceof ApiError ? e.kind : 'unavailable' })
        connect({ type: 'fail', at: Date.now() })
        return false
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
    let timer: ReturnType<typeof setTimeout> | undefined
    let failures = 0
    let busy = false
    let stopped = false
    const visible = () => document.visibilityState === 'visible'
    const stop = () => clearTimeout(timer)
    const schedule = () => {
      stop()
      if (!stopped && visible()) timer = setTimeout(() => void tick(), pollDelay(failures))
    }
    const tick = async () => {
      if (busy) return
      busy = true
      failures = (await load(true)) ? 0 : failures + 1
      busy = false
      schedule()
    }
    // Back in view or back online: check straight away and restart the cadence.
    const wake = () => {
      stop()
      if (!visible()) return
      failures = 0
      void tick()
    }
    schedule()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      stopped = true
      stop()
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [polling, load])

  const retry = () => {
    dispatch({ type: 'retry' })
    if (state.status === 'ready') void load(true)
  }

  const source = useMemo(
    () => ({ load: (fileId: string) => (token.current ? api.fetchFile(id, token.current, fileId) : Promise.reject(new ApiError('not_found'))) }),
    [api, id],
  )

  const edit = () => {
    if (state.status !== 'ready' || state.tier !== 'edit' || !token.current) return
    const parsed = parseSheet({ doc: state.doc, private: state.private })
    if (!parsed.ok) return
    saveDraft(parsed.data)
    savePublished({ id, editToken: token.current, rev: state.rev })
    window.location.assign('/?edit=1')
  }

  return (
    <FileSourceProvider source={source}>
      <ViewerView state={state} onRetry={retry} onEdit={edit} live={<LiveBadge connection={connection} />} />
    </FileSourceProvider>
  )
}
