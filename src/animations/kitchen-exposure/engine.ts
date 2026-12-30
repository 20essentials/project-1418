export interface KitchenProject {
  name: string;
  category: string;
  image: string;
}

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Point {
  x: number;
  y: number;
}

export const FLIGHT_MS = 1250;
export const FLIGHT_EASE = "cubic-bezier(0.19, 1, 0.22, 1)";
export const OVERLAY_ASPECT = 3 / 2;
export const MARGIN_X_RATIO = 0.06;
export const MARGIN_Y_RATIO = 0.11;
export const MARGIN_X_MIN = 18;
export const MARGIN_Y_MIN = 48;
export const PUSH_FACTOR = 1;
export const PUSH_FALLOFF_FLOOR = 0.45;
export const PUSH_FALLOFF_RANGE = 0.55;
export const PUSH_RADIUS_FACTOR = 1.1;
export const ENTRANCE_STAGGER_MS = 55;
export const FLIGHT_SETTLE_MS = 40;
export const TILE_ROTATIONS = [
  -0.6, 0.5, -0.35, 0.7, 0.4, -0.55, 0.65, -0.45, 0.3, -0.7, 0.55, -0.4,
];

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const tileRotation = (index: number): number =>
  TILE_ROTATIONS[index % TILE_ROTATIONS.length];

export const entranceDelay = (index: number): number =>
  index * ENTRANCE_STAGGER_MS;

export const fitRect = (
  viewportWidth: number,
  viewportHeight: number,
  aspect: number = OVERLAY_ASPECT,
): Rect => {
  const marginX = Math.max(MARGIN_X_MIN, viewportWidth * MARGIN_X_RATIO);
  const marginY = Math.max(MARGIN_Y_MIN, viewportHeight * MARGIN_Y_RATIO);
  const maxWidth = Math.max(1, viewportWidth - marginX * 2);
  const maxHeight = Math.max(1, viewportHeight - marginY * 2);
  const width = Math.min(maxWidth, maxHeight * aspect);
  const height = width / aspect;
  return {
    left: (viewportWidth - width) / 2,
    top: (viewportHeight - height) / 2,
    width,
    height,
  };
};

export const rectCenter = (rect: Rect): Point => ({
  x: rect.left + rect.width / 2,
  y: rect.top + rect.height / 2,
});

export const pushVector = (
  selected: Point,
  tile: Point,
  tileWidth: number,
  tileHeight: number,
): Point => {
  const dx = tile.x - selected.x;
  const dy = tile.y - selected.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 0.001) return { x: 0, y: 0 };
  const diagonal = Math.hypot(tileWidth, tileHeight) || 1;
  const falloff =
    PUSH_FALLOFF_FLOOR +
    PUSH_FALLOFF_RANGE * Math.exp(-distance / (diagonal * PUSH_RADIUS_FACTOR));
  const magnitude = tileWidth * PUSH_FACTOR * falloff;
  return {
    x: (dx / distance) * magnitude,
    y: (dy / distance) * magnitude,
  };
};

export const tileAriaLabel = (project: KitchenProject): string =>
  `View ${project.name}, ${project.category}`;

export const openAnnouncement = (
  project: KitchenProject,
  index: number,
  total: number,
): string =>
  `${project.name}, ${project.category}. Photo ${index + 1} of ${total}. Press Escape or activate close to return to the gallery.`;

export const closeAnnouncement = (
  project: KitchenProject,
  index: number,
  total: number,
): string =>
  `${project.name} closed. Focus returned to photo ${index + 1} of ${total}.`;
