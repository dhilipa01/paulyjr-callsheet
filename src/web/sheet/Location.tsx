import { mapLinks } from './links'
import type { SectionProps } from './contract'

export function Location({ doc }: SectionProps) {
  if (doc.locations.length === 0) return null
  return (
    <section className="sheet-section location" aria-labelledby="location-title">
      <h2 id="location-title" className="sheet-section__title">
        Location
      </h2>
      {doc.locations.map((loc) => {
        const links = loc.lat !== undefined && loc.lon !== undefined ? mapLinks(loc.lat, loc.lon) : null
        const rows: [string, string | undefined][] = [
          ['Address', loc.address],
          ['Landmark', loc.landmark],
          ['Parking', loc.parking],
        ]
        return (
          <div className="location__block" key={loc.id}>
            <h3 className="location__name">{loc.name}</h3>
            <dl className="location__facts">
              {rows.map(([label, value]) =>
                value ? (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ) : null,
              )}
            </dl>
            {links && (
              <>
                <div className="location__actions">
                  <a className="action" href={links.google} target="_blank" rel="noopener noreferrer">
                    Directions in Google Maps
                  </a>
                  <a className="action" href={links.apple} target="_blank" rel="noopener noreferrer">
                    Directions in Apple Maps
                  </a>
                  <a className="action" href={links.osm} target="_blank" rel="noopener noreferrer">
                    Open in OpenStreetMap
                  </a>
                </div>
                <p className="location__credit">Map data © OpenStreetMap contributors</p>
              </>
            )}
          </div>
        )
      })}
    </section>
  )
}
