import { describe, expect, it } from "vitest";
import {
  wrapRel,
  computeLayout,
  cardTransform,
  clampDt,
  smoothPhase,
  modIndex,
  leanFromVelocity,
  bendTarget,
  ariaText,
  PLANE_ASPECT,
  STEP,
  BEND_BASE,
  BEND_RANGE,
} from "../../animations/wedding-coil/engine";

const project = {
  name: "Villa al tramonto",
  category: "Destination wedding",
  description: "La villa si accende al calar del buio.",
  image: "/assets/wedding-coil/villa-tramonto.avif",
  link: "#galleria",
};

describe("wedding coil geometry", () => {
  it("uses the wider spiral step and keeps the front card at 37% of desktop width", () => {
    expect(STEP).toBeCloseTo(0.95, 10);
    const layout = computeLayout(1440, 900);
    const camDist = 8.1 - (layout.depth - 0.28);
    const viewH = 2 * Math.tan(((65.7 / 2) * Math.PI) / 180) * camDist;
    const frac = (2.38 * layout.scale) / (viewH * (1440 / 900));
    expect(frac).toBeCloseTo(0.37, 2);
    expect(layout.radius).toBeCloseTo(7.4 * Math.pow(1440 / 900 / 1.6, 0.3), 6);
    expect(layout.pitch).toBeCloseTo(0.52 * layout.scale, 6);
  });

  it("wraps relative indices around the closed loop", () => {
    for (let p = -12; p <= 12; p += 0.25) {
      const rel = wrapRel(0 - p, 8);
      expect(rel).toBeGreaterThanOrEqual(-4);
      expect(rel).toBeLessThan(4);
    }
  });

  it("centers the first card and mirrors the last one", () => {
    const layout = computeLayout(1440, 900);
    const first = cardTransform(0, 0, layout, 8);
    const last = cardTransform(7, 0, layout, 8);
    expect(first.y).toBeCloseTo(0);
    expect(first.z).toBeCloseTo(layout.depth - 0.28);
    expect(Math.abs(first.rotY)).toBeLessThan(1e-9);
    expect(last.x).toBeLessThan(0);
    expect(last.y).toBeLessThan(0);
    expect(cardTransform(3, 8, layout, 8).x).toBeCloseTo(
      cardTransform(3, 0, layout, 8).x,
      9,
    );
  });

  it("places the next card using the 0.95 step", () => {
    const layout = computeLayout(1440, 900);
    const t = cardTransform(1, 0, layout, 8);
    const theta = STEP;
    expect(t.x).toBeCloseTo(Math.sin(theta) * layout.radius, 6);
    expect(t.z).toBeCloseTo(Math.cos(theta) * layout.depth - 0.28, 6);
    expect(t.rotY).toBeGreaterThan(0);
  });
});

describe("wedding coil motion", () => {
  it("clamps the frame delta and smooths the phase", () => {
    expect(clampDt(2)).toBe(0.05);
    expect(clampDt(-1)).toBe(0);
    let phase = 0;
    for (let i = 0; i < 200; i++) phase = smoothPhase(phase, 7, 0.05);
    expect(Math.abs(phase - 7)).toBeLessThan(0.01);
  });

  it("limits lean and bend responses", () => {
    expect(Math.abs(leanFromVelocity(50))).toBeCloseTo(0.15);
    expect(bendTarget(0)).toBeCloseTo(BEND_BASE);
    expect(bendTarget(5)).toBeCloseTo(BEND_BASE + BEND_RANGE);
  });

  it("wraps the active index and builds Italian aria text", () => {
    expect(modIndex(-1, 8)).toBe(7);
    expect(PLANE_ASPECT).toBeCloseTo(2.38 / 1.5771, 10);
    const text = ariaText(project);
    expect(text).toContain("Villa al tramonto");
    expect(text).toContain("Destination wedding");
  });
});
