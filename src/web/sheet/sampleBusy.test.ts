import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { countOf, totalExtras } from "../../core/totals";
import { Schedule } from "./Schedule";
import { busySheet } from "./sampleBusy";

describe("busySheet", () => {
  const { doc } = busySheet;

  it("has a dozen schedule entries including a night scene after midnight", () => {
    expect(doc.scenes.length).toBeGreaterThanOrEqual(12);
    expect(
      doc.scenes.some(
        (s) => s.dn === "N" && s.call.k === "t" && s.call.m >= 1440,
      ),
    ).toBe(true);
    expect(doc.scenes.some((s) => s.kind === "move")).toBe(true);
  });

  it("inherits instructions and counts extras and scenes", () => {
    expect(doc.instructions.length).toBe(3);
    expect(totalExtras(doc)).toBe(2);
    expect(countOf(doc, "scenes")).toBe(
      doc.scenes.filter((s) => s.kind === "scene").length,
    );
    expect(countOf(doc, "scenes")).toBeLessThan(doc.scenes.length);
  });

  it("is a separate copy of the base sample", () => {
    expect(doc.scenes.length).toBeGreaterThan(5);
    expect(busySheet.private["t-mira"]?.email).toMatch(/@mock\.test$/);
  });

  {
    it("renders in order with a +1 suffix and Night chip", () => {
      const html = renderToStaticMarkup(
        createElement(Schedule, { doc, hour12: true }),
      );
      expect(html).toContain("1:00 AM +1");
      expect(html).toContain(">Night<");
      const order = [
        "Equipment load-in",
        "Breakfast",
        "31B",
        "Lunch",
        "1:00 AM +1",
        "set visit",
      ].map((t) => html.indexOf(t));
      expect([...order].sort((a, b) => a - b)).toEqual(order);
      expect(order.every((i) => i >= 0)).toBe(true);
    });
  }
});
