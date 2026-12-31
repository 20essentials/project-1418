export const STRIP_COUNT = 24;
export const TURN_DURATION_MS = 690;
export const COMMIT_THRESHOLD = 0.22;

export type TurnDirection = 1 | -1;

export interface StripPose {
  index: number;
  x: number;
  z: number;
  angle: number;
  shade: number;
  gloss: number;
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const stripAngle = (
  progress: number,
  index: number,
  direction: TurnDirection,
): number => {
  const t = clamp(progress, 0, 1);
  const s = (index + 0.5) / STRIP_COUNT;
  const wave = Math.sin(Math.PI * t);
  return (
    direction *
    (-Math.PI * t -
      0.88 * wave * Math.sin(Math.PI * s) +
      0.22 * wave * Math.sin(2 * Math.PI * s))
  );
};

export const projectStrips = (
  progress: number,
  width: number,
  direction: TurnDirection,
): StripPose[] => {
  const stripWidth = Math.max(width, 0) / STRIP_COUNT;
  const angles = Array.from({ length: STRIP_COUNT }, (_, index) =>
    stripAngle(progress, index, direction),
  );
  const widths = angles.map((angle) => stripWidth * Math.cos(angle));
  const depths = angles.map(
    (angle) => -direction * stripWidth * Math.sin(angle),
  );
  const projectedWidth = Array.from({ length: STRIP_COUNT + 1 }, () => 0);
  const projectedDepth = Array.from({ length: STRIP_COUNT + 1 }, () => 0);

  for (let index = 0; index < STRIP_COUNT; index += 1) {
    projectedWidth[index + 1] = projectedWidth[index] + widths[index];
    projectedDepth[index + 1] = projectedDepth[index] + depths[index];
  }

  return angles.map((angle, index) => {
    const x =
      direction === 1
        ? projectedWidth[index]
        : width - (projectedWidth[STRIP_COUNT] - projectedWidth[index]);
    const z =
      direction === 1
        ? projectedDepth[index]
        : projectedDepth[STRIP_COUNT] - projectedDepth[index + 1];
    const pose = {
      index,
      x,
      z,
      angle,
      shade: 0.08 + 0.32 * Math.abs(Math.sin(angle)),
      gloss: Math.max(0, Math.cos(angle)) * 0.18,
    };
    return pose;
  });
};

export const shouldCommitTurn = (progress: number): boolean =>
  clamp(progress, 0, 1) > COMMIT_THRESHOLD;

export const easeInOutCubic = (progress: number): number => {
  const t = clamp(progress, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
};
