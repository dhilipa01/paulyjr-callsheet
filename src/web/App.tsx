import { useEffect } from 'react'
import { DemoPage } from './DemoPage'
import { ViewerPage } from './share/ViewerPage'

const VIEWER_PATH = /^\/s\/([A-Za-z0-9_-]{1,64})\/?$/

export function App() {
  const match = window.location.pathname.match(VIEWER_PATH)
  const id = match?.[1]

  // The page is drawn after load, so the browser's own jump to #section happens too early.
  // The viewer's hash is its token, so this runs for the landing page only.
  useEffect(() => {
    if (id) return
    const target = decodeURIComponent(window.location.hash.slice(1))
    if (target) document.getElementById(target)?.scrollIntoView()
  }, [id])

  if (id) return <ViewerPage id={id} />
  return <DemoPage params={new URLSearchParams(window.location.search)} />
}
