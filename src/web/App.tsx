import { useEffect, useState } from 'react'

type Health = {
  ok: boolean
  db: 'up' | 'down' | 'unconfigured'
  rls: boolean | null
  version: string
}

type State = Health | 'loading' | 'error'

function describe(state: State): string {
  if (state === 'loading') return 'Checking the server…'
  if (state === 'error') return 'The server did not answer.'
  const rls = state.rls === null ? 'not checked' : state.rls ? 'on' : 'off'
  return `Server ${state.ok ? 'ok' : 'failing'}. Database ${state.db}. Row-level security ${rls}. Build ${state.version}.`
}

export function App() {
  const [state, setState] = useState<State>('loading')

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/health', { signal: controller.signal })
      .then((res) => {
        // The health route answers 503 with the same shape when the database is down.
        if (res.status === 200 || res.status === 503) return res.json() as Promise<Health>
        throw new Error(String(res.status))
      })
      .then(setState)
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === 'AbortError') return
        setState('error')
      })
    return () => controller.abort()
  }, [])

  return (
    <main className="shell">
      <h1>PaulyJr call sheet</h1>
      <p className="muted">Stage 1, the deploy check. The app itself arrives in later stages.</p>
      <p role="status">{describe(state)}</p>
    </main>
  )
}
