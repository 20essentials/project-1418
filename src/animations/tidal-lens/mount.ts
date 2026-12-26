import {
  DEFAULT_RADIUS_PCT,
  FRAG_SRC,
  KEY_FAST_STEP,
  KEY_STEP,
  VERT_SRC,
  lensRadiusTarget,
  nudgePointer,
  radiusPercentFromSlider,
  type Vec2,
} from "./engine";

export interface TidalMount {
  destroy: () => void;
}

const compileShader = (
  gl: WebGLRenderingContext,
  type: number,
  src: string,
): WebGLShader | null => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
};

const isControl = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  Boolean(target.closest("a, button, input, label, [data-tidal-controls]"));

export const mountTidalLens = (root: HTMLElement): TidalMount | null => {
  const canvas = root.querySelector<HTMLCanvasElement>("[data-tidal-canvas]");
  const afterImg = root.querySelector<HTMLElement>("[data-tidal-after]");
  const slider = root.querySelector<HTMLInputElement>("[data-tidal-diameter]");
  const lockBtn = root.querySelector<HTMLButtonElement>("[data-tidal-lock]");
  const src = root.dataset.tidalSrc;

  if (!canvas || !src) return null;

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = reducedQuery.matches;

  let cssW = 0;
  let cssH = 0;
  let rectLeft = 0;
  let rectTop = 0;
  let initialized = false;

  const pointer: Vec2 = { x: 0, y: 0 };
  const pos: Vec2 = { x: 0, y: 0 };
  const vel: Vec2 = { x: 0, y: 0 };

  let radiusPct = DEFAULT_RADIUS_PCT;
  let radius = 0;
  let locked = false;
  let dragging = false;
  let time = 0;
  let last = performance.now();
  let raf = 0;
  let running = false;
  let destroyed = false;

  let gl: WebGLRenderingContext | null = null;
  let program: WebGLProgram | null = null;
  let buffer: WebGLBuffer | null = null;
  let texture: WebGLTexture | null = null;
  let texReady = false;
  let imgW = 1;
  let imgH = 1;
  const uniforms: Record<string, WebGLUniformLocation | null> = {};

  const dpr = () => Math.min(window.devicePixelRatio || 1, 2);

  const enableFallback = () => {
    gl = null;
    texReady = false;
    root.dataset.mode = "css";
  };

  const initGl = (): boolean => {
    let context: WebGLRenderingContext | null = null;
    try {
      context = canvas.getContext("webgl", {
        alpha: true,
        depth: false,
        stencil: false,
        antialias: false,
        premultipliedAlpha: true,
      }) as WebGLRenderingContext | null;
    } catch {
      context = null;
    }
    if (!context) return false;

    const vs = compileShader(context, context.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(context, context.FRAGMENT_SHADER, FRAG_SRC);
    const prog = context.createProgram();
    if (!vs || !fs || !prog) return false;
    context.attachShader(prog, vs);
    context.attachShader(prog, fs);
    context.linkProgram(prog);
    if (!context.getProgramParameter(prog, context.LINK_STATUS)) return false;
    context.useProgram(prog);

    const buf = context.createBuffer();
    if (!buf) return false;
    context.bindBuffer(context.ARRAY_BUFFER, buf);
    context.bufferData(
      context.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      context.STATIC_DRAW,
    );
    const aPos = context.getAttribLocation(prog, "aPos");
    context.enableVertexAttribArray(aPos);
    context.vertexAttribPointer(aPos, 2, context.FLOAT, false, 0, 0);

    const tex = context.createTexture();
    if (!tex) return false;
    context.bindTexture(context.TEXTURE_2D, tex);
    context.texParameteri(
      context.TEXTURE_2D,
      context.TEXTURE_WRAP_S,
      context.CLAMP_TO_EDGE,
    );
    context.texParameteri(
      context.TEXTURE_2D,
      context.TEXTURE_WRAP_T,
      context.CLAMP_TO_EDGE,
    );
    context.texParameteri(
      context.TEXTURE_2D,
      context.TEXTURE_MIN_FILTER,
      context.LINEAR,
    );
    context.texParameteri(
      context.TEXTURE_2D,
      context.TEXTURE_MAG_FILTER,
      context.LINEAR,
    );
    context.pixelStorei(context.UNPACK_FLIP_Y_WEBGL, true);
    context.uniform1i(context.getUniformLocation(prog, "uTex"), 0);

    gl = context;
    program = prog;
    buffer = buf;
    texture = tex;
    for (const name of [
      "uCanvas",
      "uImage",
      "uLens",
      "uRadius",
      "uTime",
      "uVel",
      "uMotion",
    ]) {
      uniforms[name] = context.getUniformLocation(prog, name);
    }
    return true;
  };

  const resize = () => {
    if (!gl) return;
    const d = dpr();
    canvas.width = Math.max(Math.round(cssW * d), 1);
    canvas.height = Math.max(Math.round(cssH * d), 1);
  };

  const measure = () => {
    const r = root.getBoundingClientRect();
    cssW = Math.max(r.width, 1);
    cssH = Math.max(r.height, 1);
    rectLeft = r.left;
    rectTop = r.top;
    if (!initialized) {
      initialized = true;
      pointer.x = cssW / 2;
      pointer.y = cssH / 2;
      pos.x = pointer.x;
      pos.y = pointer.y;
      radius = lensRadiusTarget(radiusPct, cssW, cssH);
    }
    resize();
  };

  const loadTexture = (): boolean => {
    if (!gl || !texture) return false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => {
      if (!gl || !texture || destroyed) return;
      imgW = img.naturalWidth || 1;
      imgH = img.naturalHeight || 1;
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      texReady = true;
      root.dataset.mode = "webgl";
    };
    img.onerror = () => {
      if (!destroyed) enableFallback();
    };
    img.src = src;
    return true;
  };

  const drawGl = () => {
    if (!gl || !program || !texReady) return;
    const d = dpr();
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.useProgram(program);
    gl.uniform2f(uniforms.uCanvas, canvas.width, canvas.height);
    gl.uniform2f(uniforms.uImage, imgW, imgH);
    gl.uniform2f(uniforms.uLens, pos.x * d, pos.y * d);
    gl.uniform1f(uniforms.uRadius, Math.max(radius, 1) * d);
    gl.uniform1f(uniforms.uTime, time);
    gl.uniform2f(uniforms.uVel, vel.x * d, vel.y * d);
    gl.uniform1f(uniforms.uMotion, reduced ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const drawFallback = () => {
    if (!afterImg) return;
    afterImg.style.clipPath = `circle(${Math.max(radius, 1).toFixed(1)}px at ${pos.x.toFixed(1)}px ${pos.y.toFixed(1)}px)`;
  };

  const frame = (now: number) => {
    const dt = Math.min(Math.max((now - last) / 1000, 0), 0.05);
    last = now;

    const k = reduced ? 1 : 1 - Math.exp(-dt * 7);
    const prevX = pos.x;
    const prevY = pos.y;
    pos.x += (pointer.x - pos.x) * k;
    pos.y += (pointer.y - pos.y) * k;

    const instVx = dt > 0 ? (pos.x - prevX) / dt : 0;
    const instVy = dt > 0 ? (pos.y - prevY) / dt : 0;
    const vs = reduced ? 0 : 0.2;
    vel.x += (instVx - vel.x) * vs;
    vel.y += (instVy - vel.y) * vs;

    const rTarget = lensRadiusTarget(radiusPct, cssW, cssH);
    radius += (rTarget - radius) * (reduced ? 1 : 1 - Math.exp(-dt * 8));

    if (!reduced) time += dt;

    if (gl && texReady) {
      drawGl();
    } else {
      drawFallback();
    }

    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (running || destroyed) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  };

  const stop = () => {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
  };

  const toLocal = (e: PointerEvent): Vec2 => ({
    x: e.clientX - rectLeft,
    y: e.clientY - rectTop,
  });

  const onPointerDown = (e: PointerEvent) => {
    if (isControl(e.target)) return;
    dragging = true;
    try {
      root.setPointerCapture(e.pointerId);
    } catch {}
    if (!locked) {
      const p = toLocal(e);
      pointer.x = p.x;
      pointer.y = p.y;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (locked) return;
    const touch = e.pointerType !== "mouse";
    if (touch && !dragging) return;
    const p = toLocal(e);
    pointer.x = p.x;
    pointer.y = p.y;
  };

  const endDrag = (e: PointerEvent) => {
    dragging = false;
    try {
      root.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const step = e.shiftKey ? KEY_FAST_STEP : KEY_STEP;
    let dx = 0;
    let dy = 0;
    switch (e.key) {
      case "ArrowLeft":
        dx = -step;
        break;
      case "ArrowRight":
        dx = step;
        break;
      case "ArrowUp":
        dy = -step;
        break;
      case "ArrowDown":
        dy = step;
        break;
      default:
        return;
    }
    const next = nudgePointer(pos, dx, dy, cssW, cssH);
    pointer.x = next.x;
    pointer.y = next.y;
    e.preventDefault();
  };

  const onLockClick = () => {
    locked = !locked;
    lockBtn?.setAttribute("aria-pressed", String(locked));
  };

  const onSliderInput = () => {
    if (!slider) return;
    const v = Number(slider.value);
    if (Number.isFinite(v)) radiusPct = radiusPercentFromSlider(v);
  };

  const onReducedChange = () => {
    reduced = reducedQuery.matches;
  };

  const onContextLost = (e: Event) => {
    e.preventDefault();
    enableFallback();
  };

  const onVisibility = () => {
    if (document.hidden) stop();
    else start();
  };

  root.addEventListener("pointerdown", onPointerDown);
  root.addEventListener("pointermove", onPointerMove);
  root.addEventListener("pointerup", endDrag);
  root.addEventListener("pointercancel", endDrag);
  root.addEventListener("keydown", onKeyDown);
  lockBtn?.addEventListener("click", onLockClick);
  slider?.addEventListener("input", onSliderInput);
  reducedQuery.addEventListener?.("change", onReducedChange);
  canvas.addEventListener("webglcontextlost", onContextLost);
  document.addEventListener("visibilitychange", onVisibility);

  const ro = new ResizeObserver(measure);
  ro.observe(root);

  measure();
  if (initGl()) {
    loadTexture();
  } else {
    enableFallback();
  }
  drawFallback();
  start();

  return {
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      stop();
      ro.disconnect();
      root.removeEventListener("pointerdown", onPointerDown);
      root.removeEventListener("pointermove", onPointerMove);
      root.removeEventListener("pointerup", endDrag);
      root.removeEventListener("pointercancel", endDrag);
      root.removeEventListener("keydown", onKeyDown);
      lockBtn?.removeEventListener("click", onLockClick);
      slider?.removeEventListener("input", onSliderInput);
      reducedQuery.removeEventListener?.("change", onReducedChange);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      document.removeEventListener("visibilitychange", onVisibility);
      if (gl) {
        if (texture) gl.deleteTexture(texture);
        if (program) gl.deleteProgram(program);
        if (buffer) gl.deleteBuffer(buffer);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
      gl = null;
      program = null;
      buffer = null;
      texture = null;
      delete root.dataset.mode;
    },
  };
};
