import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (name: string) => readFileSync(new URL(name, import.meta.url), 'utf8')

// CSS layers are ordered by first appearance. If component CSS loads before styles.css, the
// components layer ends up below reset and base, and reset rules silently beat component rules.
describe('cascade layer order', () => {
  it('styles.css declares the layers in order, with components after base', () => {
    const css = read('./web/styles.css')
    const order = css.match(/@layer\s+([a-z, ]+);/)?.[1]?.split(',').map((name) => name.trim())
    expect(order).toEqual(['reset', 'tokens', 'base', 'components', 'print'])
  })

  it('main.tsx loads styles.css before the app and its component CSS', () => {
    const main = read('./web/main.tsx')
    const styles = main.indexOf("import './styles.css'")
    const app = main.indexOf("from './App'")
    expect(styles).toBeGreaterThan(-1)
    expect(app).toBeGreaterThan(-1)
    expect(styles).toBeLessThan(app)
  })
})
