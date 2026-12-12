import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Schedule } from "./Schedule";
import { sampleSheet } from "./sample";

const doc = sampleSheet.doc;

function render(d: typeof doc, hour12: boolean): string {
  return renderToStaticMarkup(<Schedule doc={d} hour12={hour12} />);
}

describe("Schedule", () => {
  {
    for (const hour12 of [true, false]) {
      describe(`hour12 ${hour12}`, () => {
        const html = render(doc, hour12);

        it("shows the scene number and the formatted time", () => {
          expect(html).toContain("31B");
          expect(html).toContain(hour12 ? "9:00 AM" : "09:00");
        });

        it("lists rows in time order with O/C last", () => {
          const order = [
            "Equipment load-in",
            "31B",
            "Lunch",
            "Wrap and clear",
            "set visit",
          ].map((text) => html.indexOf(text));
          expect(order.every((i) => i >= 0)).toBe(true);
          expect([...order].sort((a, b) => a - b)).toEqual(order);
          expect(html).toContain("chip--oc");
        });

        it("names the cast by character", () => {
          expect(html).toContain("Justin");
          expect(html).toContain("Ashley");
        });

        it("shows a Night chip as a word", () => {
          const night = {
            ...doc,
            scenes: doc.scenes.map((s) =>
              s.id === "s31b" ? { ...s, dn: "N" as const } : s,
            ),
          };
          const out = render(night, hour12);
          expect(out).toContain("chip--night");
          expect(out).toContain(">Night<");
          expect(html).toContain(">Day<");
        });
      });
    }
  }

  it("prints +1 for a call after midnight and sorts it after the evening rows", () => {
    const late = {
      ...doc,
      scenes: [
        ...doc.scenes,
        {
          id: "late",
          kind: "scene" as const,
          no: "99",
          desc: "Pickup shot",
          dn: "N" as const,
          call: { k: "t" as const, m: 1500 },
          castIds: [],
        },
      ],
    };
    const out = render(late, true);
    expect(out).toContain("1:00 AM +1");
    expect(out.indexOf("Wrap and clear")).toBeLessThan(
      out.indexOf("1:00 AM +1"),
    );
    expect(out.indexOf("1:00 AM +1")).toBeLessThan(out.indexOf("set visit"));
  });

  it("keeps a scene's number and Day chip with its time, before the description", () => {
    const entry = render(doc, true)
      .split('role="row"')
      .find((row) => row.includes("31B"));
    expect(entry).toBeDefined();
    const order = ["9:00 AM", "31B", ">Day<", "schedule__desc"].map((t) =>
      entry!.indexOf(t),
    );
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("renders nothing when there are no scenes", () => {
    expect(render({ ...doc, scenes: [] }, true)).toBe("");
  });
});
