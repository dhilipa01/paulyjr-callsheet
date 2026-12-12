import { useState } from 'react'
import type { Sheet } from '../core/schema'
import { EditorProvider, useDraftSheet } from './editor'
import { Lab } from './sheet/Lab'
import { sampleSheet } from './sheet/sample'
import { busySheet } from './sheet/sampleBusy'
import { SheetBar } from './sheet/SheetBar'
import { SheetPage, type PageOptions } from './sheet/SheetPage'

// Every value comes from a fixed list, so nothing in the URL is ever used as-is.
function pick<T extends string>(params: URLSearchParams, key: string, allowed: readonly T[], fallback: T): T {
  const value = params.get(key)
  return allowed.find((candidate) => candidate === value) ?? fallback
}

function keepInUrl(editing: boolean) {
  try {
    const url = new URL(window.location.href)
    if (editing) url.searchParams.set('edit', '1')
    else url.searchParams.delete('edit')
    window.history.replaceState(null, '', url)
  } catch {
    // The address bar is a convenience only.
  }
}

// The landing page: the privileged view of the sample, with editing one tap away.
export function DemoPage({ params }: { params: URLSearchParams }) {
  const tier = pick(params, 'tier', ['view', 'priv'], 'priv')
  const hour12 = pick(params, 'clock', ['12', '24'], '12') === '12'
  // The busy day is a layout test fixture: the real sample has one scene, too few to judge a layout.
  const sample = pick(params, 'sample', ['real', 'busy'], 'real')
  const stock = sample === 'busy' ? busySheet : sampleSheet
  const [wantsEdit, setWantsEdit] = useState(params.get('edit') === '1')
  // A plain view link has nothing to edit.
  const editing = tier === 'priv' && wantsEdit
  const options: PageOptions = { tier, hour12 }

  const setEditing = (next: boolean) => {
    setWantsEdit(next)
    keepInUrl(next)
  }

  return (
    <EditorProvider initial={stock} hour12={hour12} editing={editing}>
      {params.get('lab') === '1' ? <Lab options={options} params={params} sample={sample} /> : null}
      <Page
        options={options}
        editing={editing}
        stock={stock}
        canEdit={tier === 'priv'}
        onToggleEditing={() => setEditing(!editing)}
        onBeforePrint={() => setEditing(false)}
      />
    </EditorProvider>
  )
}

type PageProps = {
  stock: Sheet
  options: PageOptions
  editing: boolean
  canEdit: boolean
  onToggleEditing: () => void
  onBeforePrint: () => void
}

function Page({ stock, options, editing, canEdit, onToggleEditing, onBeforePrint }: PageProps) {
  const draft = useDraftSheet()
  // A view link shows the stock sample, never the owner's draft.
  const sheet = options.tier === 'view' || !draft ? stock : draft.sheet
  return (
    <SheetPage
      sheet={sheet}
      options={options}
      toolbar={
        <SheetBar
          sheet={sheet}
          editing={editing}
          canEdit={canEdit}
          onToggleEditing={onToggleEditing}
          onBeforePrint={onBeforePrint}
        />
      }
    />
  )
}
