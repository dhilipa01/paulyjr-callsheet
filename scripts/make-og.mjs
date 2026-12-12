// Renders docs/media/og-source.svg to public/og.png with headless Chromium.
// Usage: CHROME=/path/to/chrome node scripts/make-og.mjs
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import process from 'node:process'

const root = resolve(import.meta.dirname, '..')
const chrome = process.env.CHROME ?? 'chromium'
const font = (pkg, file) =>
  pathToFileURL(join(root, 'node_modules/@fontsource-variable', pkg, 'files', file)).href
const svg = readFileSync(join(root, 'docs/media/og-source.svg'), 'utf8')
const css = `
@font-face{font-family:'Atkinson Hyperlegible Next';font-weight:200 800;src:url(${font('atkinson-hyperlegible-next', 'atkinson-hyperlegible-next-latin-wght-normal.woff2')})}
@font-face{font-family:'Atkinson Hyperlegible Mono';font-weight:200 800;src:url(${font('atkinson-hyperlegible-mono', 'atkinson-hyperlegible-mono-latin-wght-normal.woff2')})}
html,body{margin:0;background:#fbfaf7}svg{display:block}`
const dir = mkdtempSync(join(tmpdir(), 'og-'))
const page = join(dir, 'og.html')
writeFileSync(page, `<!doctype html><meta charset="utf-8"><style>${css}</style>${svg}`)
try {
  execFileSync(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    '--force-device-scale-factor=1', '--window-size=1200,630', '--virtual-time-budget=5000',
    `--screenshot=${join(root, 'public/og.png')}`, pathToFileURL(page).href,
  ], { stdio: 'ignore', timeout: 60000 })
} finally {
  rmSync(dir, { recursive: true, force: true })
}
