import { describe, expect, it } from "vitest";
import {
  CAMERA_ROLL_MAX,
  CAMERA_WEAVE,
  MAX_SIDE_OFFSET,
  MIN_SIDE_OFFSET,
  OUTER_FRACTION,
  PANEL_AHEAD,
  PANEL_MAX_HEIGHT,
  PANEL_MAX_WIDTH,
  PANEL_OUTWARD,
  PANEL_YAW,
  PASS_BEHIND,
  STOP_STEP,
  aheadOfCamera,
  cameraRoll,
  cameraTravel,
  heroHalfWidth,
  heroIndexAt,
  isPanelInRange,
  outwardProgress,
  outwardShift,
  panelDimensions,
  panelRestX,
  panelRestZ,
  panelSide,
  panelWorldX,
  panelYaw,
  photoAlt,
  positionLabel,
  progressForHero,
  progressForScroll,
  progressToRail,
  railToProgress,
  scrollForProgress,
  sideOffsetForWidth,
  smoothstep,
  weaveX,
} from "../../animations/slipstream/engine";

const slides = [
  { width: 1920, height: 1280 },
  { width: 1280, height: 1708 },
  { width: 1280, height: 1566 },
  { width: 1920, height: 1280 },
  { width: 1280, height: 1926 },
  { width: 1920, height: 1446 },
  { width: 1280, height: 1804 },
  { width: 1920, height: 1440 },
];

describe("panel dimensions", () => {
  it("caps each print at 5.1 wide and 4.85 high while keeping its ratio", () => {
    for (const slide of slides) {
      const dims = panelDimensions(slide.width, slide.height);
      expect(dims.width).toBeLessThanOrEqual(PANEL_MAX_WIDTH + 1e-9);
      expect(dims.height).toBeLessThanOrEqual(PANEL_MAX_HEIGHT + 1e-9);
      expect(dims.width / dims.height).toBeCloseTo(
        slide.width / slide.height,
        6,
      );
      expect(
        Math.max(dims.width, PANEL_MAX_WIDTH / (slide.height / slide.width)),
      ).toBeGreaterThan(0);
    }
    const landscape = panelDimensions(1920, 1280);
    expect(landscape.width).toBeCloseTo(5.1, 6);
    expect(landscape.height).toBeCloseTo(3.4, 6);
    const portrait = panelDimensions(1280, 1708);
    expect(portrait.height).toBeCloseTo(4.85, 6);
    expect(portrait.width).toBeCloseTo(4.85 * (1280 / 1708), 6);
  });

  it("falls back to a square for invalid dimensions", () => {
    const dims = panelDimensions(0, 0);
    expect(dims.aspect).toBe(1);
    expect(dims.width).toBeCloseTo(4.85, 6);
    expect(dims.height).toBeCloseTo(4.85, 6);
  });
});

describe("staging", () => {
  it("alternates sides with the left side first", () => {
    expect([0, 1, 2, 3, -1, -2].map(panelSide)).toEqual([-1, 1, -1, 1, 1, -1]);
  });

  it("weaves the camera rail to the hero print side", () => {
    for (let i = 0; i < 8; i++) {
      expect(weaveX(i)).toBeCloseTo(panelSide(i) * CAMERA_WEAVE, 6);
    }
  });

  it("keeps the side offset inside its safety range for every print", () => {
    for (const slide of slides) {
      const offset = sideOffsetForWidth(
        panelDimensions(slide.width, slide.height).width,
      );
      expect(offset).toBeGreaterThanOrEqual(MIN_SIDE_OFFSET);
      expect(offset).toBeLessThanOrEqual(MAX_SIDE_OFFSET);
    }
    const portraitWidth = panelDimensions(1280, 1708).width;
    const portraitEdge = sideOffsetForWidth(portraitWidth) + portraitWidth / 2;
    expect(portraitEdge).toBeCloseTo(OUTER_FRACTION * heroHalfWidth(), 6);
    const landscapeEdge = sideOffsetForWidth(5.1) + 5.1 / 2;
    expect(landscapeEdge).toBeGreaterThanOrEqual(MIN_SIDE_OFFSET + 5.1 / 2);
    expect(landscapeEdge).toBeLessThan(heroHalfWidth());
  });

  it("places prints 6.8 units ahead along the negative z axis", () => {
    expect(panelRestZ(0)).toBeCloseTo(-PANEL_AHEAD, 6);
    expect(panelRestZ(3)).toBeCloseTo(-(3 * STOP_STEP + PANEL_AHEAD), 6);
    expect(aheadOfCamera(0, 0)).toBeCloseTo(PANEL_AHEAD, 6);
    expect(aheadOfCamera(3, 3 * STOP_STEP)).toBeCloseTo(PANEL_AHEAD, 6);
  });

  it("yaws each print toward the centre from alternating signs", () => {
    expect(panelYaw(0)).toBeCloseTo(PANEL_YAW, 6);
    expect(panelYaw(1)).toBeCloseTo(-PANEL_YAW, 6);
    expect(panelYaw(2)).toBeCloseTo(panelYaw(0), 6);
  });
});

describe("camera travel", () => {
  it("travels 4.9 units per stop and maps progress linearly", () => {
    expect(cameraTravel(8)).toBeCloseTo(7 * STOP_STEP, 6);
    expect(cameraTravel(1)).toBe(0);
    expect(progressToRail(0.5, 8)).toBeCloseTo(3.5 * STOP_STEP, 6);
    expect(railToProgress(progressToRail(0.37, 8), 8)).toBeCloseTo(0.37, 6);
    expect(progressToRail(2, 8)).toBeCloseTo(7 * STOP_STEP, 6);
    expect(railToProgress(-5, 8)).toBe(0);
    expect(railToProgress(100, 3)).toBe(1);
    expect(railToProgress(5, 1)).toBe(0);
  });

  it("rolls the camera up to 0.07 radians at every stop", () => {
    expect(cameraRoll(0)).toBeCloseTo(-CAMERA_ROLL_MAX, 6);
    expect(cameraRoll(STOP_STEP)).toBeCloseTo(CAMERA_ROLL_MAX, 6);
    expect(cameraRoll(2 * STOP_STEP)).toBeCloseTo(-CAMERA_ROLL_MAX, 6);
    expect(cameraRoll(STOP_STEP / 2)).toBeCloseTo(0, 6);
    for (let rail = 0; rail <= 7 * STOP_STEP; rail += 0.7) {
      expect(Math.abs(cameraRoll(rail))).toBeLessThanOrEqual(
        CAMERA_ROLL_MAX + 1e-9,
      );
    }
  });
});

describe("outward pass", () => {
  it("uses a clamped smoothstep", () => {
    expect(smoothstep(-1)).toBe(0);
    expect(smoothstep(0)).toBe(0);
    expect(smoothstep(0.5)).toBe(0.5);
    expect(smoothstep(1)).toBe(1);
    expect(smoothstep(3)).toBe(1);
  });

  it("keeps prints in formation until they approach the camera", () => {
    expect(outwardProgress(PANEL_AHEAD)).toBe(0);
    expect(outwardShift(PANEL_AHEAD)).toBe(0);
    expect(outwardShift(PANEL_AHEAD + 4)).toBe(0);
    expect(outwardProgress(-PASS_BEHIND)).toBeCloseTo(1, 6);
    expect(outwardShift(-PASS_BEHIND)).toBeCloseTo(PANEL_OUTWARD, 6);
    expect(outwardProgress(-PASS_BEHIND - 3)).toBeCloseTo(1, 6);
  });

  it("moves a passing print outward monotonically on its own side", () => {
    let previous = -1;
    for (let ahead = PANEL_AHEAD; ahead >= -PASS_BEHIND; ahead -= 0.25) {
      const progress = outwardProgress(ahead);
      expect(progress).toBeGreaterThanOrEqual(previous);
      previous = progress;
    }
    const dims = panelDimensions(1280, 1708);
    const index = 1;
    const rest = panelRestX(index, dims.width);
    const railS = index * STOP_STEP + PANEL_AHEAD - 0.3;
    const halfway = aheadOfCamera(index, railS);
    expect(halfway).toBeCloseTo(0.3, 6);
    const world = panelWorldX(index, railS, dims.width);
    expect(panelSide(index)).toBe(1);
    expect(world).toBeCloseTo(rest + outwardShift(halfway), 6);
    expect(world).toBeGreaterThan(rest);
    const far = panelWorldX(
      index,
      index * STOP_STEP + PANEL_AHEAD + PASS_BEHIND,
      dims.width,
    );
    expect(far).toBeCloseTo(rest + PANEL_OUTWARD, 6);
  });

  it("culls prints behind the camera or deep in the fog", () => {
    expect(isPanelInRange(PANEL_AHEAD)).toBe(true);
    expect(isPanelInRange(-PASS_BEHIND + 0.01)).toBe(true);
    expect(isPanelInRange(-PASS_BEHIND)).toBe(false);
    expect(isPanelInRange(25.5)).toBe(false);
  });
});

describe("hero and scroll mapping", () => {
  it("snaps to the nearest stop", () => {
    expect(heroIndexAt(0, 8)).toBe(0);
    expect(heroIndexAt(1 / 7, 8)).toBe(1);
    expect(heroIndexAt(0.5, 8)).toBe(4);
    expect(heroIndexAt(1, 8)).toBe(7);
    expect(heroIndexAt(2, 8)).toBe(7);
    expect(heroIndexAt(-1, 8)).toBe(0);
    expect(progressForHero(3, 8)).toBeCloseTo(3 / 7, 6);
    expect(progressForHero(3, 1)).toBe(0);
  });

  it("maps scroll pixels inside the pinned range", () => {
    expect(scrollForProgress(0.25, 1200, 5800)).toBeCloseTo(2650, 6);
    expect(progressForScroll(2650, 1200, 5800)).toBeCloseTo(0.25, 6);
    expect(progressForScroll(0, 1200, 5800)).toBe(0);
    expect(progressForScroll(99999, 1200, 5800)).toBe(1);
  });

  it("builds accessible labels", () => {
    expect(photoAlt(0, 8, "A street.")).toBe(
      "Street photograph 1 of 8. A street.",
    );
    expect(positionLabel(6, 8, "A street.")).toBe(
      "Photograph 7 of 8: A street.",
    );
  });
});
