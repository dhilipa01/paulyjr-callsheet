import { AddRow, LIST_LIMITS, RowTools, TextField, blankRow, useEditor } from "../editor";
import { directionsLink } from "./links";
import type { SectionProps } from "./contract";
import { DecimalField } from "./DecimalField";
import { PlaceSearch } from "./PlaceSearch";

function LocationEditor({ doc }: Pick<SectionProps, "doc">) {
  const ed = useEditor();
  if (!ed) return null;
  const { dispatch, sheet } = ed;
  return (
    <section className="sheet-section location" aria-labelledby="location-title">
      <h2 id="location-title" className="sheet-section__title">
        Location
      </h2>
      {doc.locations.map((loc, index) => {
        const set = (patch: Record<string, string | number | undefined>) =>
          dispatch({ type: "updateRow", section: "locations", id: loc.id, patch });
        // An emptied optional text field removes the value instead of storing "".
        const text = (key: "address" | "landmark" | "parking", label: string) => (
          <TextField
            label={label}
            showLabel
            value={loc[key] ?? ""}
            maxLength={300}
            onChange={(v) => set({ [key]: v === "" ? undefined : v })}
          />
        );
        return (
          <div className="location__block location__block--edit no-print" key={loc.id}>
            <div className="location__edit-head">
              <TextField
                label="Name"
                showLabel
                value={loc.name}
                required
                maxLength={120}
                onChange={(v) => set({ name: v })}
              />
              <RowTools
                label={loc.name}
                index={index}
                count={doc.locations.length}
                onMove={(delta) => dispatch({ type: "moveRow", section: "locations", id: loc.id, delta })}
                onRemove={() => dispatch({ type: "removeRow", section: "locations", id: loc.id })}
              />
            </div>
            <PlaceSearch
              initialQuery={loc.name}
              onPick={(hit) => set({ name: hit.name, address: hit.address, lat: hit.lat, lon: hit.lon })}
            />
            {text("address", "Address")}
            {text("landmark", "Landmark")}
            {text("parking", "Parking")}
            <fieldset className="location__position">
              <legend>Map position (latitude, longitude)</legend>
              <DecimalField
                label="Latitude"
                showLabel
                value={loc.lat}
                min={-90}
                max={90}
                places={6}
                onChange={(v) => set({ lat: v })}
              />
              <DecimalField
                label="Longitude"
                showLabel
                value={loc.lon}
                min={-180}
                max={180}
                places={6}
                onChange={(v) => set({ lon: v })}
              />
              <p className="location__opens">
                Used for the Get directions button. Also used for the forecast and the sun times. Search place fills these in.
              </p>
            </fieldset>
          </div>
        );
      })}
      {doc.locations.length < LIST_LIMITS.locations ? (
        <div className="no-print">
          <AddRow
            label="Add location"
            onClick={() => dispatch({ type: "addRow", section: "locations", row: blankRow("locations", sheet) })}
          />
        </div>
      ) : null}
    </section>
  );
}

export function Location({
  doc,
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
}: SectionProps & { userAgent?: string }) {
  const ed = useEditor();
  if (ed) return <LocationEditor doc={doc} />;
  if (doc.locations.length === 0) return null;
  return (
    <section
      className="sheet-section location"
      aria-labelledby="location-title"
    >
      <h2 id="location-title" className="sheet-section__title">
        Location
      </h2>
      {doc.locations.map((loc) => {
        const link =
          loc.lat !== undefined && loc.lon !== undefined
            ? directionsLink(loc.lat, loc.lon, userAgent)
            : null;
        const rows: [string, string | undefined][] = [
          ["Address", loc.address],
          ["Landmark", loc.landmark],
          ["Parking", loc.parking],
        ];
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
            {link && (
              <div className="location__actions">
                <a
                  className="action"
                  href={link.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Get directions
                </a>
                <span className="location__opens">
                  {link.provider === "apple"
                    ? "Opens Apple Maps"
                    : "Opens Google Maps"}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}
