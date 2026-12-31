import { describe, expect, it } from "vitest";
import {
  COMMIT_THRESHOLD,
  STRIP_COUNT,
  easeInOutCubic,
  projectStrips,
  shouldCommitTurn,
  stripAngle,
} from "../../animations/the-last-ferry/engine";

describe("The Last Ferry page-turn geometry", () => {
  it("keeps the page flat at rest and turns each strip through half a revolution", () => {
    expect(stripAngle(0, 0, 1)).toBe(0);
    expect(stripAngle(1, 0, 1)).toBeCloseTo(-Math.PI);
    expect(stripAngle(1, 0, -1)).toBeCloseTo(Math.PI);
  });

  it("projects all 24 strips from a shared, cumulative hinge", () => {
    const poses = projectStrips(0, 480, 1);
    expect(poses).toHaveLength(STRIP_COUNT);
    expect(poses[0].x).toBe(0);
    expect(poses[1].x).toBe(20);
    expect(poses[STRIP_COUNT - 1].x).toBe(460);

    const backwardRest = projectStrips(0, 480, -1);
    expect(backwardRest[0].x).toBe(0);
    expect(backwardRest[1].x).toBe(20);
    expect(backwardRest[STRIP_COUNT - 1].x).toBe(460);

    const turned = projectStrips(1, 480, 1);
    expect(turned[STRIP_COUNT - 1].x).toBeCloseTo(-460);
    expect(turned.every((pose) => Number.isFinite(pose.z))).toBe(true);

    const backwardTurned = projectStrips(1, 480, -1);
    expect(backwardTurned[0].x).toBeCloseTo(960);
    expect(backwardTurned[STRIP_COUNT - 1].x).toBeCloseTo(500);
  });

  it("uses the full normalized page width for its staggered bend", () => {
    const progress = 0.5;
    const middleStrip = Math.floor(STRIP_COUNT / 2);
    const angle = stripAngle(progress, middleStrip, 1);
    expect(angle).toBeCloseTo(
      -Math.PI * progress -
        0.88 * Math.sin(Math.PI * progress) * Math.sin(Math.PI * 0.5208333333) +
        0.22 *
          Math.sin(Math.PI * progress) *
          Math.sin(2 * Math.PI * 0.5208333333),
    );
  });

  it("keeps neighboring strip hinges contiguous throughout either turn", () => {
    const width = 480;
    const stripWidth = width / STRIP_COUNT;

    for (const direction of [1, -1] as const) {
      for (const progress of [0, 0.18, 0.5, 0.82, 1]) {
        const poses = projectStrips(progress, width, direction);
        for (let index = 0; index < STRIP_COUNT - 1; index += 1) {
          const currentDepth =
            -direction * stripWidth * Math.sin(poses[index].angle);
          const nextDepth =
            -direction * stripWidth * Math.sin(poses[index + 1].angle);
          expect(
            poses[index].x + stripWidth * Math.cos(poses[index].angle),
          ).toBeCloseTo(poses[index + 1].x);
          if (direction === 1) {
            expect(poses[index].z + currentDepth).toBeCloseTo(
              poses[index + 1].z,
            );
          } else {
            expect(poses[index].z).toBeCloseTo(poses[index + 1].z + nextDepth);
          }
        }
      }
    }
  });

  it("commits only after the drag passes the stated threshold", () => {
    expect(shouldCommitTurn(COMMIT_THRESHOLD)).toBe(false);
    expect(shouldCommitTurn(COMMIT_THRESHOLD + 0.001)).toBe(true);
    expect(shouldCommitTurn(0)).toBe(false);
    expect(shouldCommitTurn(1)).toBe(true);
  });

  it("uses a symmetric, bounded easing curve", () => {
    expect(easeInOutCubic(0)).toBe(0);
    expect(easeInOutCubic(0.5)).toBe(0.5);
    expect(easeInOutCubic(1)).toBe(1);
  });
});
