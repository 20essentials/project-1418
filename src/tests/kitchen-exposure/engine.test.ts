import { describe, expect, it } from "vitest";
import {
  FLIGHT_MS,
  OVERLAY_ASPECT,
  closeAnnouncement,
  entranceDelay,
  fitRect,
  openAnnouncement,
  pushVector,
  rectCenter,
  tileAriaLabel,
  tileRotation,
} from "../../animations/kitchen-exposure/engine";

const project = {
  name: "Brick Loft Kitchen",
  category: "Industrial brick renovation",
  image: "/assets/kitchen-exposure/brick-loft.avif",
};

describe("kitchen exposure engine", () => {
  it("fits the overlay inside a desktop viewport at the 3:2 aspect", () => {
    const rect = fitRect(1280, 960);
    expect(rect.width / rect.height).toBeCloseTo(OVERLAY_ASPECT, 5);
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.top).toBeGreaterThanOrEqual(0);
    expect(rect.left + rect.width).toBeLessThanOrEqual(1280);
    expect(rect.top + rect.height).toBeLessThanOrEqual(960);
    const center = rectCenter(rect);
    expect(center.x).toBeCloseTo(640, 5);
    expect(center.y).toBeCloseTo(480, 5);
  });

  it("fits the overlay inside a portrait mobile viewport", () => {
    const rect = fitRect(390, 844);
    expect(rect.left).toBeGreaterThanOrEqual(0);
    expect(rect.top).toBeGreaterThanOrEqual(0);
    expect(rect.left + rect.width).toBeLessThanOrEqual(390);
    expect(rect.top + rect.height).toBeLessThanOrEqual(844);
    expect(rect.width).toBeGreaterThan(0);
  });

  it("pushes neighboring tiles away from the selected tile", () => {
    const selected = { x: 0, y: 0 };
    const right = pushVector(selected, { x: 292, y: 0 }, 276, 202);
    const left = pushVector(selected, { x: -292, y: 0 }, 276, 202);
    expect(right.x).toBeGreaterThan(100);
    expect(right.y).toBeCloseTo(0, 5);
    expect(left.x).toBeCloseTo(-right.x, 5);
    expect(pushVector(selected, selected, 276, 202)).toEqual({ x: 0, y: 0 });
  });

  it("keeps the literal timing, stagger and accessible copy", () => {
    expect(FLIGHT_MS).toBe(1250);
    expect(entranceDelay(3)).toBe(165);
    expect(tileRotation(0)).toBeCloseTo(-0.6, 5);
    expect(tileAriaLabel(project)).toContain("Brick Loft Kitchen");
    expect(openAnnouncement(project, 0, 12)).toContain("Photo 1 of 12");
    expect(closeAnnouncement(project, 0, 12)).toContain("closed");
  });
});
