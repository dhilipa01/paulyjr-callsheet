import type { Doc } from '../../core/schema'
import { formatCall, sortByCall } from '../../core/time'
import type { SectionProps } from './contract'
import './Schedule.css'

type Scene = Doc['scenes'][number]

function names(scene: Scene, doc: Doc): string {
  const characters = new Map(doc.talent.map((t) => [t.id, t.character]))
  return scene.castIds
    .map((id) => characters.get(id))
    .filter((c): c is string => c !== undefined)
    .join(', ')
}

function Row({ scene, doc, hour12 }: { scene: Scene; doc: Doc; hour12: boolean }) {
  const cast = names(scene, doc)
  const location = doc.locations.find((l) => l.id === scene.locationId)?.name
  const time = <span className="time">{formatCall(scene.call, { hour12 })}</span>

  return (
    <div role="row" className={`schedule__row schedule__row--${scene.kind}`}>
      <div role="cell" className="schedule__cell schedule__time">
        {scene.call.k === 'oc' ? <span className="chip chip--oc">{time}</span> : time}
      </div>
      <div role="none" className="schedule__what">
        <div role="cell" className="schedule__cell schedule__sc">
          {scene.no}
        </div>
        <div role="cell" className="schedule__cell schedule__dn">
          {scene.dn === 'D' ? <span className="chip chip--day">Day</span> : null}
          {scene.dn === 'N' ? <span className="chip chip--night">Night</span> : null}
        </div>
        <div role="cell" className="schedule__cell schedule__desc">
          {scene.kind === 'move' ? <strong className="schedule__move">Move</strong> : null}
          {scene.desc}
        </div>
      </div>
      <div role="none" className="schedule__who">
        <div role="cell" className="schedule__cell schedule__cast">
          {cast ? (
            <>
              <span className="schedule__label">Cast: </span>
              {cast}
            </>
          ) : null}
        </div>
        <div role="cell" className="schedule__cell schedule__loc">
          {location ? (
            <>
              <span className="schedule__label">Location: </span>
              {location}
            </>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function Schedule({ doc, hour12 }: SectionProps) {
  if (doc.scenes.length === 0) return null
  const rows = sortByCall(doc.scenes, (s) => s.call)

  return (
    <section className="sheet-section schedule" aria-labelledby="schedule-title">
      <h2 id="schedule-title" className="sheet-section__title">
        Schedule
      </h2>
      <div role="table" className="schedule__table" aria-labelledby="schedule-title">
        <div role="row" className="schedule__head">
          <div role="columnheader">Time</div>
          <div role="columnheader">Sc</div>
          <div role="columnheader">D/N</div>
          <div role="columnheader">Description</div>
          <div role="columnheader">Cast</div>
          <div role="columnheader">Location</div>
        </div>
        {rows.map((scene) => (
          <Row key={scene.id} scene={scene} doc={doc} hour12={hour12} />
        ))}
      </div>
    </section>
  )
}
