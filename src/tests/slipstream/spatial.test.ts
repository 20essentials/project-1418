import { describe, expect, it } from "vitest";
import {
  CAMERA_WEAVE,
  EXT_STOPS_AFTER,
  EXT_STOPS_BEFORE,
  PANEL_AHEAD,
  STOP_STEP,
  aheadOfCamera,
  weaveX,
} from "../../animations/slipstream/engine";
import { curve } from "../../animations/slipstream/spatial";

describe("slipstream camera rail", () => {
  it("builds a centripetal Catmull-Rom rail through the weave stops", () => {
    const rail = curve(8);
    expect(rail.curve).toBeInstanceOf(Object);
    expect(rail.curve.curveType).toBe("centripetal");
    expect(rail.firstStop).toBe(-EXT_STOPS_BEFORE);
    expect(rail.lastStop).toBe(7 + EXT_STOPS_AFTER);
    expect(rail.curve.points.length).toBe(rail.lastStop - rail.firstStop + 1);
  });

  it("passes exactly through every camera stop", () => {
    const rail = curve(8);
    for (let i = 0; i < 8; i++) {
      const point = rail.pointAt(i * STOP_STEP);
      expect(point.x).toBeCloseTo(weaveX(i), 5);
      expect(point.y).toBeCloseTo(0, 6);
      expect(point.z).toBeCloseTo(-i * STOP_STEP, 5);
    }
  });

  it("offsets the gaze target two stops ahead of the camera", () => {
    const rail = curve(8);
    const hero = 3;
    const s = hero * STOP_STEP;
    const camera = rail.pointAt(s);
    const gaze = rail.pointAt(s + 2 * STOP_STEP);
    expect(camera.x).toBeCloseTo(weaveX(hero), 5);
    expect(gaze.x).toBeCloseTo(weaveX(hero + 2), 5);
    expect(gaze.x).toBeCloseTo(camera.x, 5);
    expect(gaze.z).toBeLessThan(camera.z);
    expect(aheadOfCamera(hero, s)).toBeCloseTo(PANEL_AHEAD, 6);
  });

  it("bends the rail smoothly between stops", () => {
    const rail = curve(8);
    const start = rail.pointAt(0);
    const mid = rail.pointAt(STOP_STEP / 2);
    const end = rail.pointAt(STOP_STEP);
    expect(mid.z).toBeCloseTo(-STOP_STEP / 2, 5);
    expect(mid.x).toBeCloseTo(0, 5);
    const tail = rail.pointAt(STOP_STEP * 0.75);
    expect(tail.x).toBeGreaterThan(0);
    expect(tail.x).toBeLessThan(CAMERA_WEAVE);
    expect(start.x).toBeCloseTo(-CAMERA_WEAVE, 5);
    expect(end.x).toBeCloseTo(CAMERA_WEAVE, 5);
  });

  it("clamps samples beyond the extended rail", () => {
    const rail = curve(8);
    const first = rail.pointAt(-1000);
    expect(first.z).toBeCloseTo(EXT_STOPS_BEFORE * STOP_STEP, 6);
    const last = rail.pointAt(1000);
    expect(last.z).toBeCloseTo(-(7 + EXT_STOPS_AFTER) * STOP_STEP, 6);
  });
});
