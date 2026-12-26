import { describe, expect, it, vi } from "vitest";
import {
  wrapRel,
  computeLayout,
  cardTransform,
  clampDt,
  smoothPhase,
  wheelImpulse,
  settleTarget,
  modIndex,
  homeTarget,
  leanFromVelocity,
  bendTarget,
  ariaText,
  buildCover,
  PLANE_ASPECT,
  BEND_BASE,
  BEND_RANGE,
} from "../../animations/portfolio-coil/engine";

const project = {
  name: "FORME",
  category: "Architecture",
  description: "Concrete volumes shaped by light.",
  image: "https://example.com/forme.webp",
  link: "#forme",
};

describe("wrapRel", () => {
  it("keeps relative index inside [-n/2, n/2)", () => {
    const n = 6;
    for (let p = -12; p <= 12; p += 0.25) {
      const rel = wrapRel(0 - p, n);
      expect(rel).toBeGreaterThanOrEqual(-3);
      expect(rel).toBeLessThan(3);
    }
  });

  it("wraps a card landing behind the loop", () => {
    expect(wrapRel(0 - 5, 6)).toBeCloseTo(1);
    expect(wrapRel(5 - 0, 6)).toBeCloseTo(-1);
  });
});

describe("computeLayout", () => {
  it("scales the front card to 37% of desktop width", () => {
    const layout = computeLayout(1440, 900);
    const camDist = 8.1 - (layout.depth - 0.28);
    const viewH = 2 * Math.tan(((65.7 / 2) * Math.PI) / 180) * camDist;
    const frac = (2.38 * layout.scale) / (viewH * (1440 / 900));
    expect(frac).toBeCloseTo(0.37, 2);
    expect(layout.pitch).toBeCloseTo(0.52 * layout.scale, 6);
  });

  it("scales the front card to 77% of phone width and keeps shallow pitch", () => {
    const layout = computeLayout(390, 844);
    const camDist = 8.1 - (layout.depth - 0.28);
    const viewH = 2 * Math.tan(((65.7 / 2) * Math.PI) / 180) * camDist;
    const frac = (2.38 * layout.scale) / (viewH * (390 / 844));
    expect(frac).toBeCloseTo(0.77, 2);
    expect(layout.pitch).toBeCloseTo(0.52 * layout.scale, 6);
    expect(layout.pitch).toBeLessThan(1);
  });
});

describe("cardTransform", () => {
  const layout = computeLayout(1440, 900);

  it("centers the first card at phase 0 facing the camera", () => {
    const t = cardTransform(0, 0, layout, 6);
    expect(t.y).toBeCloseTo(0);
    expect(t.z).toBeCloseTo(layout.depth - 0.28);
    expect(Math.abs(t.rotY)).toBeLessThan(1e-9);
    expect(t.visible).toBe(true);
  });

  it("places the next card higher and to the right on advance", () => {
    const t = cardTransform(1, 0, layout, 6);
    expect(t.x).toBeGreaterThan(0);
    expect(t.y).toBeGreaterThan(0);
    expect(t.rotY).toBeGreaterThan(0);
    expect(Math.abs(t.y)).toBeCloseTo(layout.pitch, 6);
  });

  it("mirrors the trailing card to the left", () => {
    const t = cardTransform(5, 0, layout, 6);
    expect(t.x).toBeLessThan(0);
    expect(t.y).toBeLessThan(0);
  });

  it("hides cards that turn away from the camera", () => {
    const t = cardTransform(2, 0, layout, 6);
    const rel = wrapRel(2 - 0, 6);
    const theta = rel * 0.73;
    const rotY = Math.atan2(
      layout.depth * Math.sin(theta),
      layout.radius * Math.cos(theta),
    );
    if (Math.abs(rotY) > Math.PI / 2) expect(t.visible).toBe(false);
  });

  it("wraps around the closed loop", () => {
    const a = cardTransform(0, 6, layout, 6);
    const b = cardTransform(0, 0, layout, 6);
    expect(a.x).toBeCloseTo(b.x, 9);
    expect(a.z).toBeCloseTo(b.z, 9);
  });
});

describe("phase math", () => {
  it("clamps dt at 0.05s", () => {
    expect(clampDt(0.001)).toBeCloseTo(0.001);
    expect(clampDt(2)).toBeCloseTo(0.05);
    expect(clampDt(-1)).toBe(0);
  });

  it("smooths phase with the damped lerp", () => {
    let phase = 0;
    for (let i = 0; i < 200; i++) phase = smoothPhase(phase, 3, 0.05);
    expect(Math.abs(phase - 3)).toBeLessThan(0.01);
  });

  it("clamps each wheel impulse", () => {
    expect(wheelImpulse(99999, 0, 0)).toBeCloseTo(0.256);
    expect(wheelImpulse(-99999, 0, 0)).toBeCloseTo(-0.256);
    expect(wheelImpulse(3, 0, 1)).toBeCloseTo(0.1584);
    expect(wheelImpulse(0, -5, 0)).toBeCloseTo(-0.008);
  });

  it("settles to the nearest project index", () => {
    expect(settleTarget(2.4)).toBe(2);
    expect(settleTarget(-0.6)).toBe(-1);
    expect(modIndex(-1, 6)).toBe(5);
    expect(modIndex(7.2, 6)).toBe(1);
  });

  it("returns Home to the first project position", () => {
    expect(homeTarget(3.5, 6)).toBe(0);
    expect(homeTarget(9.5, 6)).toBe(6);
    expect(modIndex(homeTarget(9.5, 6), 6)).toBe(0);
  });
});

describe("velocity responses", () => {
  it("adds a restrained lean proportional to velocity", () => {
    expect(Math.abs(leanFromVelocity(0))).toBe(0);
    expect(Math.abs(leanFromVelocity(50))).toBe(0.15);
    expect(leanFromVelocity(2)).toBeCloseTo(-0.1);
  });

  it("raises the bend toward 0.42 under rapid input", () => {
    expect(bendTarget(0)).toBeCloseTo(BEND_BASE);
    expect(bendTarget(5)).toBeCloseTo(BEND_BASE + BEND_RANGE);
    expect(bendTarget(0.55)).toBeCloseTo(0.3 + 0.12 * 0.5);
  });
});

describe("aria", () => {
  it("builds descriptive text", () => {
    const text = ariaText(project);
    expect(text).toContain("FORME");
    expect(text).toContain("Architecture");
    expect(text).toContain("Concrete volumes");
  });
});

describe("buildCover", () => {
  const fakeCtx = () => {
    const rec =
      (method: string) =>
      (...args: unknown[]) => {
        calls.push({ method, args });
      };
    const calls: { method: string; args: unknown[] }[] = [];
    return {
      calls,
      ctx: {
        fillStyle: "",
        strokeStyle: "",
        lineWidth: 1,
        font: "",
        textAlign: "",
        textBaseline: "",
        fillRect: rec("fillRect"),
        fillText: rec("fillText"),
        stroke: rec("stroke"),
        fill: rec("fill"),
        beginPath: rec("beginPath"),
        moveTo: rec("moveTo"),
        lineTo: rec("lineTo"),
        arc: rec("arc"),
        roundRect: rec("roundRect"),
        createLinearGradient: () => ({ addColorStop: vi.fn() }),
        measureText: () => ({ width: 10 }),
      },
    };
  };

  it("draws a typographic cover with the project name", () => {
    const { ctx, calls } = fakeCtx();
    const doc = {
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ctx,
      }),
    } as unknown as Document;
    const canvas = buildCover(project, 0, doc);
    expect(canvas).not.toBeNull();
    expect(canvas?.width).toBe(1200);
    expect(canvas?.height).toBe(796);
    const texts = calls
      .filter((c) => c.method === "fillText")
      .map((c) => c.args[0]);
    expect(texts).toContain("FORME");
  });

  it("returns null when the canvas is unsupported", () => {
    const doc = {
      createElement: () => ({ width: 0, height: 0, getContext: () => null }),
    } as unknown as Document;
    expect(buildCover(project, 2, doc)).toBeNull();
  });
});

describe("constants", () => {
  it("matches the specified plane geometry", () => {
    expect(PLANE_ASPECT).toBeCloseTo(2.38 / 1.5771, 10);
  });
});
