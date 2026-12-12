import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Schedule } from "./Schedule";
import { EditorProvider } from "../editor";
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

describe("Schedule in editing mode", () => {
  const editHtml = (sheet = sampleSheet) =>
    renderToStaticMarkup(
      <EditorProvider initial={sheet} hour12 editing>
        <Schedule doc={sheet.doc} hour12 />
      </EditorProvider>,
    );

  it("gives every row a time button and the three add buttons", () => {
    const html = editHtml();
    expect((html.match(/class="ed-time"/g) ?? []).length).toBe(
      doc.scenes.length,
    );
    expect(html).toContain("Add scene");
    expect(html).toContain("Add note");
    expect(html).toContain("Add company move");
    expect(html).toContain("no-print");
  });

  it("counts scenes only, not notes or moves", () => {
    const scenes = doc.scenes.filter((s) => s.kind === "scene").length;
    expect(scenes).toBeLessThan(doc.scenes.length);
    expect(editHtml()).toContain(`(${scenes} total)`);
  });

  it("offers an Edit button per row on phones", () => {
    expect(editHtml()).toContain("schedule__editbtn");
    expect(editHtml()).toContain('aria-label="Edit scene 31B');
  });

  it("has no move buttons because order follows call time", () => {
    expect(editHtml()).not.toContain("Move scene");
  });

  it("shows the hidden notice and dims the rows when the schedule is hidden", () => {
    const hidden = {
      ...sampleSheet,
      doc: { ...sampleSheet.doc, hidden: ["schedule" as const] },
    };
    const html = editHtml(hidden);
    expect(html).toContain("Schedule will be hidden on this call sheet.");
    expect(html).toContain("schedule__dim");
    expect(editHtml()).not.toContain("will be hidden");
  });

  it("keeps the rows in call order", () => {
    const html = editHtml();
    const at = (t: string) => html.indexOf(t);
    expect(at("Equipment load-in")).toBeLessThan(at("EXT. CHURCH STEPS"));
    expect(at("Lunch")).toBeLessThan(at("Wrap and clear"));
  });

  it("is untouched outside an editor", () => {
    expect(render(doc, true)).not.toContain("ed-time");
  });
});
