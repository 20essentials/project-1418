import { describe, expect, it } from "vitest";
import {
  COLS,
  ROWS,
  N_TILES,
  STEP_X,
  STEP_Y,
  fitDistance,
  modIndex,
  settledSpring,
  snapTarget,
  stepSpring,
  tileCenter,
  tileDelay,
  tileTransition,
  wallRotation,
  wheelStep,
  dragTarget,
  counterText,
  homeTarget,
  ariaText,
  type HingeProject,
} from "../../animations/hinge/engine";

const project: HingeProject = {
  name: "FORME",
  category: "Architecture",
  description: "Concrete volumes.",
  image: "https://example.com/forme-cover.webp",
  link: "#",
};

describe("hinge wall geometry", () => {
  it("builds a four by three grid of tiles", () => {
    expect(COLS).toBe(4);
    expect(ROWS).toBe(3);
    expect(N_TILES).toBe(12);
  });

  it("centers tiles with the literal prompt spacing", () => {
    expect(tileCenter(0, 0)).toEqual({ x: -1.5 * STEP_X, y: 1 * STEP_Y });
    expect(tileCenter(1, 0)).toEqual({ x: -0.5 * STEP_X, y: 1 * STEP_Y });
    expect(tileCenter(3, 2)).toEqual({ x: 1.5 * STEP_X, y: -1 * STEP_Y });
  });

  it("cascades tile delays by column and row", () => {
    expect(tileDelay(0, 0)).toBe(0);
    expect(tileDelay(3, 2)).toBeCloseTo(3 * 0.11 + 2 * 0.075, 10);
  });

  it("completes every tile by fraction 1 so integer phases are flat", () => {
    for (let col = 0; col < COLS; col++) {
      for (let row = 0; row < ROWS; row++) {
        const pose = tileTransition(1, col, row);
        expect(pose.eased).toBeCloseTo(1, 6);
        expect(pose.rotY).toBeCloseTo(Math.PI, 6);
        expect(pose.arc).toBeCloseTo(0, 6);
      }
    }
  });

  it("starts flat at fraction zero", () => {
    const pose = tileTransition(0, 2, 1);
    expect(pose.eased).toBe(0);
    expect(pose.rotY).toBe(0);
    expect(pose.arc).toBe(0);
    expect(pose.z).toBe(0);
  });
});

describe("hinge spring and input math", () => {
  it("never moves faster than 0.85 projects per second when capped", () => {
    let phase = 0;
    let velocity = 0;
    const target = 4;
    for (let i = 0; i < 600; i++) {
      const s = stepSpring(phase, target, velocity, 1 / 60, 3.6, true);
      expect(Math.abs(s.moved)).toBeLessThanOrEqual(0.85 / 60 + 1e-12);
      phase = s.phase;
      velocity = s.velocity;
    }
    expect(settledSpring(phase, target, velocity)).toBe(true);
  });

  it("converges with the uncapped drag omega", () => {
    let phase = 0;
    let velocity = 0;
    for (let i = 0; i < 240; i++) {
      const s = stepSpring(phase, 1, velocity, 1 / 60, 14, false);
      phase = s.phase;
      velocity = s.velocity;
    }
    expect(Math.abs(phase - 1)).toBeLessThan(0.0001);
  });

  it("snaps targets and wraps indices modulo n", () => {
    expect(snapTarget(2.42)).toBe(2);
    expect(snapTarget(-0.7)).toBe(-1);
    expect(modIndex(7, 6)).toBe(1);
    expect(modIndex(-1, 6)).toBe(5);
    expect(homeTarget(-2, 6)).toBe(-6);
  });

  it("clamps wheel impulses on the dominant axis", () => {
    expect(wheelStep(100, 2000, 0)).toBe(150 * 0.0035);
    expect(wheelStep(2000, 100, 0)).toBe(150 * 0.0035);
    expect(wheelStep(400, 0, 0)).toBe(150 * 0.0035);
    expect(wheelStep(-400, 0, 0)).toBe(-150 * 0.0035);
    expect(wheelStep(0, 4, 1)).toBeCloseTo(4 * 33 * 0.0035, 10);
  });

  it("applies the literal drag divisor formulas", () => {
    expect(dragTarget(2, -220, 0, 1000, 800)).toBeCloseTo(2 + 220 / 420, 10);
    expect(dragTarget(2, 0, 500, 1000, 800)).toBeCloseTo(2 + 500 / 480, 10);
    expect(dragTarget(5, -200, 0, 800, 800)).toBeCloseTo(5 + 200 / 336, 10);
  });

  it("fits the camera distance with the prompt formula", () => {
    expect(fitDistance(2)).toBe(8.4);
    expect(fitDistance(0.4)).toBeGreaterThan(8.4);
    const t = Math.tan(((38 / 2) * Math.PI) / 180);
    expect(fitDistance(0.4)).toBeCloseTo(6.8 / (2 * t * 0.4), 10);
  });

  it("rotates the wall group with eased pointer offsets", () => {
    const rot = wallRotation(0.5, -0.5);
    expect(rot.y).toBeCloseTo(-0.19 + 0.5 * 0.11, 10);
    expect(rot.x).toBeCloseTo(-0.09 - 0.5 * 0.065, 10);
    expect(rot.z).toBe(-0.045);
  });

  it("formats counters and aria copy", () => {
    expect(counterText(0, 6)).toBe("01 / 06");
    expect(counterText(5, 6)).toBe("06 / 06");
    expect(ariaText(project, 2, 6)).toContain("Project 3 of 6");
    expect(ariaText(project, 0, 6)).toContain("FORME — Architecture");
  });
});
