import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES, checkAttachment, formatBytes } from '../../core/attachments'
import type { Doc } from '../../core/schema'
import { useEditor } from '../editor'
import { TrashIcon } from '../editor/icons'
import { ApiError, createApi, type FileMeta } from '../share/api'
import { loadPublished } from '../share/published'
import './Attachments.css'

type Attachment = NonNullable<Doc['attachments']>[number]

/** Where the bytes come from. The access token travels in a header, so a plain link cannot fetch a file. */
export type FileSource = { load: (fileId: string) => Promise<Blob> }

const FileSourceContext = createContext<FileSource | null>(null)

export function FileSourceProvider({ source, children }: { source: FileSource; children: ReactNode }) {
  return <FileSourceContext.Provider value={source}>{children}</FileSourceContext.Provider>
}

const api = createApi()

const TYPE_LABEL: Record<Attachment['type'], string> = {
  'application/pdf': 'PDF',
  'image/png': 'PNG',
  'image/jpeg': 'JPEG',
}

const ERRORS: Record<string, string> = {
  empty: 'That file is empty.',
  too_large: `Files can be at most ${formatBytes(MAX_ATTACHMENT_BYTES)}.`,
  type: 'Only PDF, PNG and JPEG files can be attached.',
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

// The tab is opened inside the click, before the fetch, so a popup blocker allows it.
async function show(source: FileSource, file: Attachment) {
  const tab = window.open('', '_blank')
  if (!tab) throw new Error('blocked')
  tab.opener = null
  try {
    const blob = await source.load(file.id)
    tab.location.href = URL.createObjectURL(blob)
  } catch (e) {
    tab.close()
    throw e
  }
}

function FileActions({ file, source, onError }: { file: Attachment; source: FileSource | null; onError: (m: string) => void }) {
  if (!source) return null
  const run = (job: Promise<void>) => job.catch(() => onError(`Could not open ${file.name}. Try again.`))
  const isImage = file.type !== 'application/pdf'
  return (
    <span className="attachments__actions no-print">
      {isImage ? (
        <button type="button" className="action" aria-label={`Open ${file.name}`} onClick={() => void run(show(source, file))}>
          Open
        </button>
      ) : null}
      <button
        type="button"
        className="action"
        aria-label={`Download ${file.name}, ${formatBytes(file.size)}`}
        onClick={() => void run(source.load(file.id).then((blob) => save(blob, file.name)))}
      >
        Download
      </button>
    </span>
  )
}

function FileLine({ file, source, onError, children }: { file: Attachment; source: FileSource | null; onError: (m: string) => void; children?: ReactNode }) {
  return (
    <li className="attachments__item">
      <span className="attachments__name">{file.name}</span>
      <span className="attachments__meta muted">
        {TYPE_LABEL[file.type]}, {formatBytes(file.size)}
        {file.priv ? ', private links only' : ''}
      </span>
      <FileActions file={file} source={source} onError={onError} />
      {children}
    </li>
  )
}

export function Attachments({ doc }: { doc: Doc }) {
  const ed = useEditor()
  const given = useContext(FileSourceContext)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const [published] = useState(() => (ed ? loadPublished() : null))

  const editSource = useMemo<FileSource | null>(
    () => (published ? { load: (fileId) => api.fetchFile(published.id, published.editToken, fileId) } : null),
    [published],
  )
  const files = doc.attachments ?? []

  if (!ed) {
    if (files.length === 0) return null
    return (
      <section className="sheet-section attachments no-print" aria-labelledby="attachments-title">
        <h2 id="attachments-title" className="sheet-section__title">
          Attachments
        </h2>
        <ul className="attachments__list">
          {files.map((f) => (
            <FileLine key={f.id} file={f} source={given} onError={setError} />
          ))}
        </ul>
        {error ? <p role="alert" className="attachments__error">{error}</p> : null}
      </section>
    )
  }

  const setFiles = (next: Attachment[]) => ed.dispatch({ type: 'setDoc', patch: { attachments: next.length > 0 ? next : undefined } })

  const add = async (file: File) => {
    if (!published) return
    setError(null)
    if (file.size > MAX_ATTACHMENT_BYTES) return setError(ERRORS.too_large ?? '')
    setBusy(true)
    try {
      const bytes = await file.arrayBuffer()
      const check = checkAttachment(new Uint8Array(bytes))
      if (!check.ok) return setError(ERRORS[check.reason] ?? '')
      const meta: FileMeta = await api.uploadFile(published.id, published.editToken, { name: file.name, bytes })
      setFiles([...files, meta])
    } catch (e) {
      setError(
        e instanceof ApiError && e.kind === 'invalid'
          ? ERRORS.type ?? ''
          : e instanceof ApiError && e.kind === 'too_large'
            ? ERRORS.too_large ?? ''
            : e instanceof ApiError && e.kind === 'conflict'
              ? `A sheet can hold at most ${MAX_ATTACHMENTS} files.`
              : 'The file could not be uploaded. Try again.',
      )
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  const remove = (file: Attachment) => {
    setFiles(files.filter((f) => f.id !== file.id))
    // Best effort: a file left behind is never listed, so nobody can reach it.
    if (published) void api.deleteFile(published.id, published.editToken, file.id).catch(() => undefined)
  }

  const togglePrivate = (file: Attachment) =>
    setFiles(files.map((f) => (f.id === file.id ? { ...f, priv: f.priv ? undefined : true } : f)))

  const full = files.length >= MAX_ATTACHMENTS

  return (
    <section className="sheet-section attachments no-print" aria-labelledby="attachments-title">
      <h2 id="attachments-title" className="sheet-section__title">
        Attachments
      </h2>
      {published ? (
        <>
          <ul className="attachments__list">
            {files.map((f) => (
              <FileLine key={f.id} file={f} source={editSource} onError={setError}>
                <span className="attachments__tools">
                  <label className="ed-check">
                    <input type="checkbox" checked={f.priv === true} onChange={() => togglePrivate(f)} />
                    <span>
                      Private<span className="sr-only"> to {f.name}</span>
                    </span>
                  </label>
                  <button type="button" className="ed-btn ed-btn--icon ed-btn--danger" aria-label={`Remove ${f.name}`} onClick={() => remove(f)}>
                    <TrashIcon />
                  </button>
                </span>
              </FileLine>
            ))}
          </ul>
          <input
            ref={input}
            id="attachments-input"
            className="sr-only"
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            disabled={full || busy}
            tabIndex={-1}
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void add(file)
            }}
          />
          <button type="button" className="ed-btn" disabled={full || busy} onClick={() => input.current?.click()}>
            {busy ? 'Uploading...' : full ? `Limit of ${MAX_ATTACHMENTS} files reached` : 'Add file'}
          </button>
          <p className="attachments__hint muted">
            PDF, PNG or JPEG, up to {formatBytes(MAX_ATTACHMENT_BYTES)} each, {MAX_ATTACHMENTS} files at most. Private files reach only links that
            show contacts. Viewers see changes after you update the shared copy.
          </p>
          {error ? <p role="alert" className="attachments__error">{error}</p> : null}
        </>
      ) : (
        <p className="attachments__hint muted">Publish the sheet first, then you can attach files.</p>
      )}
    </section>
  )
}
