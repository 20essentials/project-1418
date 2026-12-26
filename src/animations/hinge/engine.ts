export interface HingeProject {
  name: string;
  category: string;
  description: string;
  image: string;
  link: string;
}

export const COLS = 4;
export const ROWS = 3;
export const N_TILES = COLS * ROWS;
export const TILE_W = 1.5;
export const TILE_H = 1.25;
export const TILE_D = 0.065;
export const TILE_GAP = 0.024;
export const STEP_X = TILE_W + TILE_GAP;
export const STEP_Y = TILE_H + TILE_GAP;
export const WALL_W = COLS * STEP_X - TILE_GAP;
export const WALL_H = ROWS * STEP_Y - TILE_GAP;
export const CAM_FOV = 38;
export const CAM_NEAR = 0.1;
export const CAM_FAR = 100;
export const SIDE_COLOR = 0x51645b;
export const SIDE_ROUGHNESS = 0.7;
export const SIDE_METALNESS = 0.15;
export const HEMI_SKY = 0xfff6df;
export const HEMI_GROUND = 0x172b23;
export const HEMI_INTENSITY = 2.4;
export const KEY_POSITION: [number, number, number] = [-3, 6, 8];
export const KEY_INTENSITY = 3;
export const OMEGA_IDLE = 3.6;
export const OMEGA_DRAG = 14;
export const MAX_RATE = 0.85;
export const SNAP_IDLE_MS = 140;
export const DRAG_THRESHOLD = 6;
export const HOVER_LIFT = 0.16;
export const PHOTO_W = 1200;
export const PHOTO_H = 800;

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(Math.max(v, min), max);

export const mod = (a: number, n: number): number => ((a % n) + n) % n;

export const clampDt = (dt: number): number => clamp(dt, 0, 0.05);

export const dampValue = (
  current: number,
  target: number,
  dt: number,
  omega: number,
): number => target + (current - target) * Math.exp(-omega * dt);

export const tileCenter = (
  col: number,
  row: number,
): { x: number; y: number } => ({
  x: (col - (COLS - 1) / 2) * STEP_X,
  y: ((ROWS - 1) / 2 - row) * STEP_Y,
});

export const tileDelay = (col: number, row: number): number =>
  col * 0.11 + row * 0.075;

export interface TilePose {
  eased: number;
  arc: number;
  rotY: number;
  rotX: number;
  z: number;
  offsetX: number;
  offsetY: number;
}

export const tileTransition = (
  fraction: number,
  col: number,
  row: number,
): TilePose => {
  const delay = tileDelay(col, row);
  const local = clamp(fraction * 1.48 - delay, 0, 1);
  const eased = local * local * (3 - 2 * local);
  const arc = Math.sin(Math.PI * eased);
  return {
    eased,
    arc,
    rotY: Math.PI * eased,
    rotX: arc * (row - 1) * 0.12,
    z: arc * (0.65 + row * 0.12),
    offsetX: arc * 0.12 * (col - (COLS - 1) / 2),
    offsetY: arc * 0.12 * (row - 1),
  };
};

export interface SpringState {
  phase: number;
  velocity: number;
  moved: number;
}

export const stepSpring = (
  phase: number,
  target: number,
  velocity: number,
  dt: number,
  omega: number,
  capped: boolean,
): SpringState => {
  const offset = phase - target;
  const decay = Math.exp(-omega * dt);
  const impulse = (velocity + omega * offset) * dt;
  let nextPhase = target + (offset + impulse) * decay;
  let nextVelocity = (velocity - omega * impulse) * decay;
  let moved = nextPhase - phase;
  if (capped) {
    nextVelocity = clamp(nextVelocity, -MAX_RATE, MAX_RATE);
    const maxStep = MAX_RATE * dt;
    if (Math.abs(moved) > maxStep) {
      nextPhase = phase + Math.sign(moved) * maxStep;
      moved = maxStep * Math.sign(moved);
    }
  }
  return { phase: nextPhase, velocity: nextVelocity, moved };
};

export const settledSpring = (
  phase: number,
  target: number,
  velocity: number,
): boolean => Math.abs(phase - target) < 0.0001 && Math.abs(velocity) < 0.0005;

export const wheelStep = (
  deltaY: number,
  deltaX: number,
  deltaMode: number,
): number => {
  let d = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
  if (deltaMode === 1) d *= 33;
  if (deltaMode === 2) d *= 330;
  return clamp(d, -150, 150) * 0.0035;
};

export const dragTarget = (
  dragStart: number,
  dx: number,
  dy: number,
  vw: number,
  vh: number,
): number =>
  dragStart - dx / Math.max(220, vw * 0.42) + dy / Math.max(250, vh * 0.6);

export const fitDistance = (aspect: number): number => {
  const t = Math.tan(((CAM_FOV / 2) * Math.PI) / 180);
  return Math.max(8.4, 6.8 / (2 * t * aspect));
};

export const modIndex = (phase: number, n: number): number =>
  mod(Math.round(phase), n);

export const homeTarget = (target: number, n: number): number => {
  const base = Math.round(target);
  return base - mod(base, n);
};

export const snapTarget = (target: number): number => Math.round(target);

export const wallRotation = (
  pointerX: number,
  pointerY: number,
): { x: number; y: number; z: number } => ({
  x: -0.09 + pointerY * 0.065,
  y: -0.19 + pointerX * 0.11,
  z: -0.045,
});

export const counterText = (index: number, total: number): string =>
  `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;

export const ariaText = (
  project: HingeProject,
  index: number,
  total: number,
): string =>
  `Project ${index + 1} of ${total}: ${project.name} — ${project.category}. ${project.description}`;

const COVER_STYLES = [
  {
    bg: "#202b27",
    ink: "#f2efe4",
    soft: "#8fa39a",
    accent: "#c9a15e",
    artA: "#51645b",
    artB: "#2c423b",
  },
  {
    bg: "#13181c",
    ink: "#e8f0f2",
    soft: "#6d8b96",
    accent: "#7ec6d8",
    artA: "#1e5b68",
    artB: "#0d2329",
  },
  {
    bg: "#141210",
    ink: "#f4ede2",
    soft: "#9a8f80",
    accent: "#d84a2b",
    artA: "#8a3423",
    artB: "#2b1410",
  },
  {
    bg: "#1b1822",
    ink: "#efeaf6",
    soft: "#8b7fa3",
    accent: "#6a4bd8",
    artA: "#4a34a0",
    artB: "#150f2c",
  },
  {
    bg: "#241c14",
    ink: "#f6ecd9",
    soft: "#9d8d76",
    accent: "#a5602f",
    artA: "#7a4a24",
    artB: "#2e2013",
  },
  {
    bg: "#171d14",
    ink: "#eef0e2",
    soft: "#8b9479",
    accent: "#3f6b32",
    artA: "#2f5426",
    artB: "#0d1409",
  },
];

const wrapLines = (text: string, max: number): string[] => {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (next.length > max && line) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
};

export const buildProjectCanvas = (
  project: HingeProject,
  i: number,
  doc: Document = document,
): HTMLCanvasElement | null => {
  const canvas = doc.createElement("canvas");
  canvas.width = PHOTO_W;
  canvas.height = PHOTO_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const style = COVER_STYLES[i % COVER_STYLES.length];
  ctx.fillStyle = style.bg;
  ctx.fillRect(0, 0, PHOTO_W, PHOTO_H);
  ctx.fillStyle = style.ink;
  ctx.font = "700 34px Inter, Arial, sans-serif";
  ctx.fillText(project.name, 72, 92);
  ctx.font = "400 18px Inter, Arial, sans-serif";
  ctx.fillStyle = style.soft;
  ctx.textAlign = "right";
  ctx.fillText(project.category.toUpperCase(), PHOTO_W - 72, 92);
  ctx.textAlign = "left";
  ctx.strokeStyle = style.soft;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(72, 118);
  ctx.lineTo(PHOTO_W - 72, 118);
  ctx.stroke();
  const grad = ctx.createLinearGradient(560, 220, 1128, 760);
  grad.addColorStop(0, style.artA);
  grad.addColorStop(1, style.artB);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(560, 220, 568, 540, 28);
  ctx.fill();
  ctx.fillStyle = style.accent;
  ctx.beginPath();
  ctx.arc(700, 400, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = style.ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(820, 640);
  ctx.lineTo(1020, 340);
  ctx.stroke();
  ctx.fillStyle = style.ink;
  ctx.font = "800 150px Inter, Arial, sans-serif";
  ctx.fillText(project.name, 60, 520);
  ctx.fillStyle = style.soft;
  ctx.font = "400 28px Inter, Arial, sans-serif";
  const lines = wrapLines(project.description, 34);
  lines.forEach((line, li) => {
    ctx.fillText(line, 64, 590 + li * 44);
  });
  ctx.font = "400 16px Inter, Arial, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText("HINGE", PHOTO_W - 72, 762);
  ctx.textAlign = "left";
  return canvas;
};
