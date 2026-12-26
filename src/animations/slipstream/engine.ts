export interface SlipstreamPhoto {
  file: string;
  image: string;
  alt: string;
  width: number;
  height: number;
}

export interface PanelSize {
  width: number;
  height: number;
  aspect: number;
}

export const STAGE_ASPECT = 4 / 3;
export const PANEL_MAX_WIDTH = 5.1;
export const PANEL_MAX_HEIGHT = 4.85;
export const STOP_STEP = 4.9;
export const PANEL_AHEAD = 6.8;
export const LOOK_AHEAD_STOPS = 2;
export const SCROLL_RANGE = 5800;
export const SCRUB_SECONDS = 0.38;
export const CAMERA_FOV = 47;
export const CAMERA_ROLL_MAX = 0.07;
export const CAMERA_WEAVE = 1.15;
export const PANEL_YAW = 0.14;
export const PANEL_OUTWARD = 2.4;
export const PASS_BEHIND = 4.6;
export const OUTER_FRACTION = 0.83;
export const MIN_SIDE_OFFSET = 0.98;
export const MAX_SIDE_OFFSET = 2.0;
export const VIEW_AHEAD_LIMIT = 25.5;
export const EXT_STOPS_BEFORE = 4;
export const EXT_STOPS_AFTER = 5;
export const FOG_NEAR = 6;
export const FOG_FAR = 23.5;
export const SCENE_COLOR = 0x000000;
export const MAX_PIXEL_RATIO = 2;
export const DRAG_SCROLL_X = 1.35;
export const DRAG_SCROLL_Y = 1;
export const TAP_TOLERANCE = 6;

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const panelSide = (index: number): -1 | 1 =>
  Math.abs(index) % 2 === 0 ? -1 : 1;

export const panelDimensions = (
  naturalWidth: number,
  naturalHeight: number,
): PanelSize => {
  const aspect =
    naturalWidth > 0 && naturalHeight > 0 ? naturalWidth / naturalHeight : 1;
  const height = Math.min(PANEL_MAX_HEIGHT, PANEL_MAX_WIDTH / aspect);
  return { width: height * aspect, height, aspect };
};

export const heroHalfWidth = (aspect = STAGE_ASPECT): number =>
  PANEL_AHEAD * Math.tan((CAMERA_FOV * Math.PI) / 360) * aspect;

export const sideOffsetForWidth = (
  panelWidth: number,
  aspect = STAGE_ASPECT,
): number =>
  clamp(
    OUTER_FRACTION * heroHalfWidth(aspect) - panelWidth / 2,
    MIN_SIDE_OFFSET,
    MAX_SIDE_OFFSET,
  );

export const weaveX = (stopIndex: number, weave = CAMERA_WEAVE): number =>
  panelSide(stopIndex) * weave;

export const cameraTravel = (count: number): number =>
  Math.max(count - 1, 0) * STOP_STEP;

export const progressToRail = (progress: number, count: number): number =>
  clamp(progress, 0, 1) * cameraTravel(count);

export const railToProgress = (rail: number, count: number): number => {
  const travel = cameraTravel(count);
  return travel > 0 ? clamp(rail / travel, 0, 1) : 0;
};

export const aheadOfCamera = (index: number, rail: number): number =>
  index * STOP_STEP + PANEL_AHEAD - rail;

export const smoothstep = (value: number): number => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};

export const outwardProgress = (ahead: number): number =>
  smoothstep((PANEL_AHEAD - ahead) / (PANEL_AHEAD + PASS_BEHIND));

export const outwardShift = (ahead: number): number =>
  PANEL_OUTWARD * outwardProgress(ahead);

export const panelYaw = (index: number): number =>
  -panelSide(index) * PANEL_YAW;

export const panelRestX = (
  index: number,
  panelWidth: number,
  weave = CAMERA_WEAVE,
  aspect = STAGE_ASPECT,
): number =>
  weaveX(index, weave) +
  panelSide(index) * sideOffsetForWidth(panelWidth, aspect);

export const panelRestZ = (index: number): number =>
  -(index * STOP_STEP + PANEL_AHEAD);

export const panelWorldX = (
  index: number,
  rail: number,
  panelWidth: number,
  weave = CAMERA_WEAVE,
  aspect = STAGE_ASPECT,
): number =>
  panelRestX(index, panelWidth, weave, aspect) +
  panelSide(index) * outwardShift(aheadOfCamera(index, rail));

export const cameraRoll = (rail: number, maxRoll = CAMERA_ROLL_MAX): number =>
  -maxRoll * Math.cos((Math.PI * rail) / STOP_STEP);

export const heroIndexAt = (progress: number, count: number): number => {
  if (count <= 0) return 0;
  return clamp(Math.round(clamp(progress, 0, 1) * (count - 1)), 0, count - 1);
};

export const progressForHero = (index: number, count: number): number => {
  if (count <= 1) return 0;
  return clamp(index, 0, count - 1) / (count - 1);
};

export const scrollForProgress = (
  progress: number,
  start: number,
  range = SCROLL_RANGE,
): number => start + clamp(progress, 0, 1) * range;

export const progressForScroll = (
  scrollY: number,
  start: number,
  range = SCROLL_RANGE,
): number => clamp((scrollY - start) / Math.max(range, 1), 0, 1);

export const isPanelInRange = (ahead: number): boolean =>
  ahead > -PASS_BEHIND && ahead < VIEW_AHEAD_LIMIT;

export const photoAlt = (index: number, count: number, alt: string): string =>
  `Street photograph ${index + 1} of ${count}. ${alt}`;

export const positionLabel = (
  index: number,
  count: number,
  alt: string,
): string => `Photograph ${index + 1} of ${count}: ${alt}`;
