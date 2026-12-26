export interface ReelProject {
  name: string;
  category: string;
  description: string;
  image: string;
  link: string;
}

export const PLANE_W = 2.38;
export const PLANE_H = 1.5771;
export const PLANE_ASPECT = PLANE_W / PLANE_H;
export const HALF_W = 1.19;
export const STEP = 0.73;
export const BEND_BASE = 0.3;
export const BEND_RANGE = 0.12;
export const RIPPLE = 0.006;
export const CAM_FOV = 65.7;
export const CAM_Z = 8.1;
export const Z_OFFSET = 0.28;

const VIEW_TAN = Math.tan(((CAM_FOV / 2) * Math.PI) / 180);

export const clamp = (v: number, min: number, max: number): number =>
  Math.min(Math.max(v, min), max);

export const mod = (a: number, n: number): number => ((a % n) + n) % n;

export const wrapRel = (rel: number, n: number): number => {
  const half = n / 2;
  return mod(rel + half, n) - half;
};

export interface ReelLayout {
  scale: number;
  radius: number;
  depth: number;
  pitch: number;
  frontFraction: number;
}

export const computeLayout = (vw: number, vh: number): ReelLayout => {
  const aspect = clamp(vw / Math.max(vh, 1), 0.2, 5);
  const t = clamp(1 - (aspect - 0.62) / 0.58, 0, 1);
  const frontFraction = 0.37 + 0.4 * t;
  const f = Math.pow(clamp(aspect / 1.6, 0.2, 1.3), 0.3);
  const depth = 2.4 * f;
  const camDist = CAM_Z - (depth - Z_OFFSET);
  const viewH = 2 * VIEW_TAN * camDist;
  const scale = (frontFraction * aspect * viewH) / PLANE_W;
  return {
    scale,
    radius: 5.6 * f,
    depth,
    pitch: 0.52 * scale,
    frontFraction,
  };
};

export interface CardTransform {
  x: number;
  y: number;
  z: number;
  rotX: number;
  rotY: number;
  visible: boolean;
}

export const cardTransform = (
  i: number,
  phase: number,
  layout: ReelLayout,
  n: number,
  lean = 0,
): CardTransform => {
  const rel = wrapRel(i - phase, n);
  const theta = rel * STEP;
  const x = Math.sin(theta) * layout.radius;
  const y = rel * layout.pitch;
  const z = Math.cos(theta) * layout.depth - Z_OFFSET;
  const rotY = Math.atan2(
    layout.depth * Math.sin(theta),
    layout.radius * Math.cos(theta),
  );
  const rotX = rel * -0.01 + lean;
  const visible = Math.cos(rotY) > 0.03;
  return { x, y, z, rotX, rotY, visible };
};

export const clampDt = (dt: number): number => Math.min(Math.max(dt, 0), 0.05);

export const smoothPhase = (
  phase: number,
  target: number,
  dt: number,
): number => phase + (target - phase) * (1 - Math.exp(-13 * dt));

export const wheelImpulse = (
  dy: number,
  dx: number,
  deltaMode: number,
): number => {
  const d = Math.abs(dy) >= Math.abs(dx) ? dy : dx;
  const v = deltaMode === 1 ? d * 33 : d;
  return clamp(v, -160, 160) * 0.0016;
};

export const settleTarget = (target: number): number => Math.round(target);

export const modIndex = (target: number, n: number): number =>
  mod(Math.round(target), n);

export const homeTarget = (target: number, n: number): number => {
  const base = Math.round(target);
  return base - mod(base, n);
};

export const leanFromVelocity = (vel: number): number =>
  clamp(vel * -0.05, -0.15, 0.15);

export const bendTarget = (lead: number): number =>
  BEND_BASE + BEND_RANGE * clamp(lead / 1.1, 0, 1);

export const ariaText = (p: ReelProject): string =>
  `${p.name} — ${p.category}. ${p.description}`;

export interface CoverStyle {
  bg: string;
  ink: string;
  soft: string;
  accent: string;
  artA: string;
  artB: string;
}

const COVER_STYLES: CoverStyle[] = [
  {
    bg: "#ece7dd",
    ink: "#262421",
    soft: "#948c7e",
    accent: "#b4552d",
    artA: "#b4552d",
    artB: "#e8decf",
  },
  {
    bg: "#e9eff0",
    ink: "#17333a",
    soft: "#7d9aa0",
    accent: "#0e6f7a",
    artA: "#0e6f7a",
    artB: "#d3e6e7",
  },
  {
    bg: "#f0ede6",
    ink: "#141414",
    soft: "#8f8b84",
    accent: "#d84a2b",
    artA: "#d84a2b",
    artB: "#efe9df",
  },
  {
    bg: "#efeaf2",
    ink: "#241f2e",
    soft: "#948b9e",
    accent: "#6a4bd8",
    artA: "#6a4bd8",
    artB: "#e6def0",
  },
  {
    bg: "#f2eae0",
    ink: "#35281f",
    soft: "#9c8b7a",
    accent: "#a5602f",
    artA: "#a5602f",
    artB: "#ecdfce",
  },
  {
    bg: "#eef0e4",
    ink: "#22301e",
    soft: "#8b9479",
    accent: "#3f6b32",
    artA: "#3f6b32",
    artB: "#e2e8d2",
  },
];

const COVER_W = 1200;
const COVER_H = 796;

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
  return lines.slice(0, 2);
};

export const buildCover = (
  project: ReelProject,
  i = 0,
  doc: Document = document,
): HTMLCanvasElement | null => {
  const canvas = doc.createElement("canvas");
  canvas.width = COVER_W;
  canvas.height = COVER_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const style = COVER_STYLES[i % COVER_STYLES.length];
  ctx.fillStyle = style.bg;
  ctx.fillRect(0, 0, COVER_W, COVER_H);
  ctx.fillStyle = style.ink;
  ctx.font = "700 30px Inter, Arial, sans-serif";
  ctx.fillText(project.name, 72, 88);
  ctx.font = "400 17px Inter, Arial, sans-serif";
  ctx.fillStyle = style.soft;
  ctx.textAlign = "right";
  ctx.fillText("Work     Studio     Contact", COVER_W - 72, 88);
  ctx.textAlign = "left";
  ctx.beginPath();
  ctx.moveTo(72, 116);
  ctx.lineTo(COVER_W - 72, 116);
  ctx.stroke();
  ctx.fillStyle = style.accent;
  ctx.font = "700 21px Inter, Arial, sans-serif";
  ctx.fillText(project.category.toUpperCase(), 72, 236);
  ctx.fillStyle = style.ink;
  ctx.font = "800 132px Inter, Arial, sans-serif";
  ctx.fillText(project.name, 64, 396);
  ctx.fillStyle = style.soft;
  ctx.font = "400 25px Inter, Arial, sans-serif";
  const lines = wrapLines(project.description, 44);
  lines.forEach((line, li) => {
    ctx.fillText(line, 72, 452 + li * 40);
  });
  const grad = ctx.createLinearGradient(770, 210, 1130, 560);
  grad.addColorStop(0, style.artA);
  grad.addColorStop(1, style.artB);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(770, 210, 360, 350, 24);
  ctx.fill();
  ctx.fillStyle = style.accent;
  ctx.beginPath();
  ctx.arc(868, 320, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = style.ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(950, 480);
  ctx.lineTo(1096, 300);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.strokeStyle = style.soft;
  ctx.beginPath();
  ctx.moveTo(72, 716);
  ctx.lineTo(COVER_W - 72, 716);
  ctx.stroke();
  ctx.fillStyle = style.soft;
  ctx.font = "400 15px Inter, Arial, sans-serif";
  ctx.fillText(`© 2026 ${project.name}`, 72, 752);
  ctx.textAlign = "right";
  ctx.fillText("Next project →", COVER_W - 72, 752);
  ctx.textAlign = "left";
  return canvas;
};
