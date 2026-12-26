export const MIN_RADIUS_PCT = 0.08;
export const MAX_RADIUS_PCT = 0.8;
export const DEFAULT_RADIUS_PCT = 0.3;
export const KEY_STEP = 48;
export const KEY_FAST_STEP = 120;

export const VERT_SRC = `
attribute vec2 aPos;
void main() {
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

export const FRAG_SRC = `
precision highp float;

uniform sampler2D uTex;
uniform vec2 uCanvas;
uniform vec2 uImage;
uniform vec2 uLens;
uniform float uRadius;
uniform float uTime;
uniform vec2 uVel;
uniform float uMotion;

vec2 coverUv(vec2 p) {
  float s = max(uCanvas.x / uImage.x, uCanvas.y / uImage.y);
  vec2 scaled = uImage * s;
  vec2 off = (uCanvas - scaled) * 0.5;
  vec2 ip = (p - off) / s;
  return vec2(ip.x / uImage.x, 1.0 - ip.y / uImage.y);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uCanvas.y - gl_FragCoord.y);

  vec3 sampled = texture2D(uTex, coverUv(p)).rgb;
  float luma = dot(sampled, vec3(0.299, 0.587, 0.114));
  vec3 before = vec3(luma);

  vec2 d = p - uLens;
  float dist = length(d);
  float ang = atan(d.y, d.x);

  float speed = length(uVel) * uMotion;
  float wob = uMotion * (
    0.05 * sin(3.0 * ang + uTime * 0.8) +
    0.035 * sin(5.0 * ang - uTime * 1.15) +
    0.02 * sin(8.0 * ang + uTime * 0.5)
  );
  float stretch = min(speed / max(uRadius, 1.0), 0.12);
  float velAng = atan(uVel.y, uVel.x);
  float r = uRadius * (1.0 + wob + stretch * cos(2.0 * (ang - velAng)));

  float tu = dist / max(r, 1.0);
  float t = clamp(tu, 0.0, 1.0);
  float inside = 1.0 - smoothstep(r - 1.5, r + 1.5, dist);

  vec3 col = before;
  if (inside > 0.0) {
    float pinch = 0.12 * t * t * t;
    vec2 sp = uLens + d * (1.0 - pinch);

    float rimT = smoothstep(0.45, 1.0, t);
    float split = (1.5 + uRadius * 0.015) * rimT;
    vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
    vec3 after;
    after.r = texture2D(uTex, coverUv(sp - dir * split)).r;
    after.g = texture2D(uTex, coverUv(sp)).g;
    after.b = texture2D(uTex, coverUv(sp + dir * split)).b;

    col = mix(before, after, inside);

    float rimBand = smoothstep(0.62, 0.9, t) * (1.0 - smoothstep(0.92, 1.0, t));
    float streak = pow(max(0.0, sin(ang * 3.0 - uTime * 1.2 + 0.6)), 6.0)
      + 0.6 * pow(max(0.0, sin(ang * 2.0 + uTime * 0.85 + 2.4)), 10.0);
    col += vec3(1.0) * rimBand * streak * 0.35 * uMotion;

    float line = smoothstep(0.985, 1.0, tu)
      * (1.0 - smoothstep(1.0, 1.0 + 2.0 / max(r, 1.0), tu));
    col += vec3(0.85) * line * 0.3;
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

export interface Vec2 {
  x: number;
  y: number;
}

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

export const radiusPercentFromSlider = (value: number): number =>
  clamp(value / 100, MIN_RADIUS_PCT, MAX_RADIUS_PCT);

export const lensRadiusTarget = (
  radiusPct: number,
  width: number,
  height: number,
): number => radiusPct * Math.min(width, height);

export const dampedFollow = (
  current: number,
  target: number,
  dt: number,
  rate: number,
): number => current + (target - current) * (1 - Math.exp(-dt * rate));

export const smoothstep = (
  edge0: number,
  edge1: number,
  value: number,
): number => {
  const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const coverUv = (p: Vec2, canvas: Vec2, image: Vec2): Vec2 => {
  const s = Math.max(canvas.x / image.x, canvas.y / image.y);
  const scaledX = image.x * s;
  const scaledY = image.y * s;
  const offX = (canvas.x - scaledX) * 0.5;
  const offY = (canvas.y - scaledY) * 0.5;
  const ipX = (p.x - offX) / s;
  const ipY = (p.y - offY) / s;
  return { x: ipX / image.x, y: 1 - ipY / image.y };
};

export const nudgePointer = (
  pointer: Vec2,
  dx: number,
  dy: number,
  width: number,
  height: number,
): Vec2 => ({
  x: clamp(pointer.x + dx, 0, width),
  y: clamp(pointer.y + dy, 0, height),
});
