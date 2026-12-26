import { describe, expect, it } from "vitest";
import {
  FRAG_SRC,
  MAX_RADIUS_PCT,
  MIN_RADIUS_PCT,
  VERT_SRC,
  clamp,
  coverUv,
  dampedFollow,
  lensRadiusTarget,
  nudgePointer,
  radiusPercentFromSlider,
  smoothstep,
} from "../../animations/tidal-lens/engine";

describe("tidal lens engine", () => {
  it("clamps values", () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-2, 0, 3)).toBe(0);
    expect(clamp(1.5, 0, 3)).toBe(1.5);
  });

  it("maps slider values to radius percentages", () => {
    expect(radiusPercentFromSlider(30)).toBeCloseTo(0.3);
    expect(radiusPercentFromSlider(1)).toBe(MIN_RADIUS_PCT);
    expect(radiusPercentFromSlider(100)).toBe(MAX_RADIUS_PCT);
  });

  it("scales the lens radius by the smallest stage side", () => {
    expect(lensRadiusTarget(0.3, 1200, 800)).toBeCloseTo(240);
    expect(lensRadiusTarget(0.3, 390, 844)).toBeCloseTo(117);
  });

  it("damps follow toward the target", () => {
    const next = dampedFollow(0, 100, 0.016, 7);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(100);
    expect(dampedFollow(100, 100, 0.016, 7)).toBe(100);
    expect(dampedFollow(0, 100, 10, 7)).toBeCloseTo(100, 4);
  });

  it("interpolates smoothstep edges", () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 0)).toBe(0);
    expect(smoothstep(0, 1, 0.5)).toBe(0.5);
    expect(smoothstep(0, 1, 1)).toBe(1);
    expect(smoothstep(0, 1, 2)).toBe(1);
  });

  it("computes cover-fit uv coordinates", () => {
    const center = coverUv(
      { x: 500, y: 250 },
      { x: 1000, y: 500 },
      { x: 800, y: 800 },
    );
    expect(center.x).toBeCloseTo(0.5);
    expect(center.y).toBeCloseTo(0.5);
    const topLeft = coverUv(
      { x: 0, y: 0 },
      { x: 1000, y: 500 },
      { x: 800, y: 800 },
    );
    expect(topLeft.x).toBeCloseTo(0);
    expect(topLeft.y).toBeCloseTo(0.75);
  });

  it("nudges the pointer within bounds", () => {
    expect(nudgePointer({ x: 50, y: 50 }, 20, -10, 100, 100)).toEqual({
      x: 70,
      y: 40,
    });
    expect(nudgePointer({ x: 95, y: 5 }, 48, -48, 100, 100)).toEqual({
      x: 100,
      y: 0,
    });
  });

  it("ships both shader stages", () => {
    expect(VERT_SRC).toContain("gl_Position");
    expect(FRAG_SRC).toContain("uniform sampler2D uTex");
  });
});
