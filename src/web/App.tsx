import { useEffect } from 'react'
import { Lab } from './sheet/Lab'
import { sampleSheet } from './sheet/sample'
import { busySheet } from './sheet/sampleBusy'
import { SheetPage, type PageOptions } from './sheet/SheetPage'

// Every value comes from a fixed list, so nothing in the URL is ever used as-is.
function pick<T extends string>(params: URLSearchParams, key: string, allowed: readonly T[], fallback: T): T {
  const value = params.get(key)
  return allowed.find((candidate) => candidate === value) ?? fallback
}

export function App() {
  // The page is drawn after load, so the browser's own jump to #section happens too early.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1))
    if (id) document.getElementById(id)?.scrollIntoView()
  }, [])

  const params = new URLSearchParams(window.location.search)
  const options: PageOptions = {
    tier: pick(params, 'tier', ['view', 'priv'], 'view'),
    hour12: pick(params, 'clock', ['12', '24'], '12') === '12',
  }
  // The busy day is a layout test fixture: the real sample has one scene, too few to judge a layout.
  const sample = pick(params, 'sample', ['real', 'busy'], 'real')

  return (
    <>
      {params.get('lab') === '1' ? <Lab options={options} params={params} sample={sample} /> : null}
      <SheetPage sheet={sample === 'busy' ? busySheet : sampleSheet} options={options} />
    </>
  )
}
