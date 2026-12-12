import type { CSSProperties } from 'react'
import type { Doc } from '../../core/schema'
import { formatCall, sortByCall } from '../../core/time'

type Timed = { id: string; label: string; m: number }

// Lane packing assumes a narrow strip, so wider screens only gain room.
const REF_WIDTH = 300
const CHAR_PX = 6.6
const PAD_PX = 12
const MAX_STAGGER = 10

interface Placed {
  item: Timed
  pct: number
  lane: number
  end: boolean
  text: string
}

function widthOf(label: string, time: string): number {
  return Math.max(label.length, time.length) * CHAR_PX + PAD_PX
}

function place(items: Timed[], time: (m: number) => string): Placed[] {
  const first = items[0]
  const last = items[items.length - 1]
  if (!first || !last) return []
  const span = last.m - first.m
  const lanes: Array<Array<[number, number]>> = []
  return items.map((item, index) => {
    const pct = span > 0 ? ((item.m - first.m) / span) * 100 : (index / (items.length - 1)) * 100
    const text = time(item.m)
    const w = widthOf(item.label, text)
    const x = (pct / 100) * REF_WIDTH
    const end = x + w > REF_WIDTH
    const from = end ? x - w : x
    const to = end ? x : x + w
    let lane = 0
    const clash = (n: number) => (lanes[n] ?? []).some(([a, b]) => from < b && to > a)
    while (clash(lane)) lane += 1
    ;(lanes[lane] ??= []).push([from, to])
    return { item, pct, lane, end, text }
  })
}

export function DayTimeline({ doc, hour12 }: { doc: Doc; hour12: boolean }) {
  const timed: Timed[] = sortByCall(
    doc.keyTimes.filter((k) => k.call.k === 't'),
    (k) => k.call,
  ).flatMap((k) => (k.call.k === 't' ? [{ id: k.id, label: k.label, m: k.call.m }] : []))
  if (timed.length < 2) return null

  const show = (m: number) => formatCall({ k: 't', m }, { hour12 })
  const placed = place(timed, show)
  // Even lanes sit above the line, odd lanes below.
  const above = Math.max(...placed.map((p) => (p.lane % 2 === 0 ? Math.floor(p.lane / 2) + 1 : 0)))
  const below = Math.max(0, ...placed.map((p) => (p.lane % 2 === 1 ? Math.floor(p.lane / 2) + 1 : 0)))
  const frame = { '--above': above, '--below': below } as CSSProperties

  return (
    <>
      <div className="daytl" style={frame} aria-hidden="true">
        <div className="daytl__line" />
        {placed.map((p, index) => {
          const side = p.lane % 2 === 0 ? 'above' : 'below'
          const key = /first shot/i.test(p.item.label)
          const cls = [
            'daytl__tick',
            `daytl__tick--${side}`,
            p.end ? 'daytl__tick--end' : '',
            key ? 'daytl__tick--key' : '',
          ]
            .filter(Boolean)
            .join(' ')
          const style = {
            '--x': `${p.pct}%`,
            '--level': Math.floor(p.lane / 2),
            '--i': Math.min(index, MAX_STAGGER),
          } as CSSProperties
          return (
            <div key={p.item.id} className={cls} style={style}>
              <span className="daytl__text">
                <span className="daytl__label">
                  <span className="time">{p.text}</span>
                </span>
                <span className="daytl__name">{p.item.label}</span>
              </span>
            </div>
          )
        })}
      </div>
      <ol className="sr-only">
        {placed.map((p) => (
          <li key={p.item.id}>
            {p.item.label}: {p.text}
          </li>
        ))}
      </ol>
    </>
  )
}
