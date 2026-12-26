import * as THREE from "three";
import {
  PLANE_W,
  PLANE_H,
  HALF_W,
  BEND_BASE,
  RIPPLE,
  CAM_FOV,
  CAM_Z,
  PLANE_ASPECT,
  smoothPhase,
  wheelImpulse,
  settleTarget,
  modIndex,
  homeTarget,
  leanFromVelocity,
  bendTarget,
  clampDt,
  cardTransform,
  computeLayout,
  ariaText,
  type ReelProject,
  type ReelLayout,
} from "./engine";

const VERTEX_SHADER = `
uniform float uBend;
uniform float uTime;
uniform float uRipple;
varying vec2 vUv;
varying float vShade;
void main() {
  vUv = uv;
  vec3 p = position;
  float angle = (p.x / ${HALF_W}) * uBend;
  float radius = ${HALF_W} / uBend;
  p.z += (cos(angle) - 1.0) * radius;
  p.x = sin(angle) * radius;
  p.y += sin(uTime * 0.7 + position.x * 3.1) * uRipple;
  vShade = 0.9 + 0.1 * cos(angle);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;

const FRAGMENT_SHADER = `
uniform sampler2D uMap;
uniform float uTexAspect;
varying vec2 vUv;
varying float vShade;
void main() {
  vec2 uv = vUv;
  if (uTexAspect > ${PLANE_ASPECT.toFixed(6)}) {
    uv.x = (uv.x - 0.5) * (${PLANE_ASPECT.toFixed(6)} / uTexAspect) + 0.5;
  } else {
    uv.y = (uv.y - 0.5) * (uTexAspect / ${PLANE_ASPECT.toFixed(6)}) + 0.5;
  }
  vec2 q = abs(uv - 0.5) - vec2(0.5) + 0.04;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.04;
  float w = fwidth(d);
  float alpha = 1.0 - smoothstep(-w * 1.5, w * 1.5, d);
  if (alpha < 0.003) discard;
  vec4 tex = texture2D(uMap, uv);
  gl_FragColor = vec4(tex.rgb * vShade, alpha * tex.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

interface Card {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  uniforms: {
    uMap: { value: THREE.Texture | null };
    uTexAspect: { value: number };
    uBend: { value: number };
    uTime: { value: number };
    uRipple: { value: number };
  };
}

const readProjects = (section: HTMLElement): ReelProject[] => {
  const el = section.querySelector<HTMLScriptElement>(
    'script[type="application/json"][data-coil-projects]',
  );
  if (!el || !el.textContent) return [];
  try {
    const parsed: unknown = JSON.parse(el.textContent);
    return Array.isArray(parsed) ? (parsed as ReelProject[]) : [];
  } catch {
    return [];
  }
};

const sameOriginAsset = (src: string): string => {
  try {
    return new URL(src, window.location.href).pathname;
  } catch {
    return src;
  }
};

export interface MountResult {
  destroy: () => void;
}

export const mountReel = (section: HTMLElement): MountResult | null => {
  if (section.dataset.coilInit) return null;
  section.dataset.coilInit = "true";

  const canvas = section.querySelector<HTMLCanvasElement>("[data-coil-canvas]");
  const hint = section.querySelector<HTMLElement>("[data-coil-hint]");
  const live = section.querySelector<HTMLElement>("[data-coil-live]");
  const projects = readProjects(section);
  const n = projects.length;
  if (!canvas || n === 0) return null;

  const gallery = new URLSearchParams(window.location.search).has("gallery");
  if (hint && gallery) hint.style.display = "none";

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  const dispatchFallback = () => {
    canvas.setAttribute("hidden", "");
    section.dispatchEvent(
      new CustomEvent("coil:fallback", {
        detail: {
          sources: projects.map((project) => ({
            ...project,
            src: project.image,
          })),
        },
      }),
    );
  };

  const tryCreateRenderer = (): THREE.WebGLRenderer | null => {
    try {
      const candidate = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
      if (candidate.getContext()) return candidate;
      candidate.dispose();
    } catch {
      /* WebGL unavailable */
    }
    return null;
  };

  const renderer = tryCreateRenderer();
  if (!renderer) {
    dispatchFallback();
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAM_FOV, 1, 0.1, 40);
  camera.position.set(0, 0, CAM_Z);

  const geometry = new THREE.PlaneGeometry(PLANE_W, PLANE_H, 48, 24);
  const loader = new THREE.TextureLoader();

  const cards: Card[] = projects.map((project) => {
    const uniforms = {
      uMap: { value: null as THREE.Texture | null },
      uTexAspect: { value: PLANE_ASPECT },
      uBend: { value: BEND_BASE },
      uTime: { value: 0 },
      uRipple: { value: RIPPLE },
    };
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms,
      transparent: true,
    });
    const mesh = new THREE.Mesh(geometry, material);
    scene.add(mesh);
    loader.load(sameOriginAsset(project.image), (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      const img = tex.image as { width: number; height: number } | undefined;
      if (img && img.height) uniforms.uTexAspect.value = img.width / img.height;
      uniforms.uMap.value = tex;
    });
    return { mesh, uniforms };
  });

  let layout: ReelLayout = computeLayout(window.innerWidth, window.innerHeight);
  let target = 0;
  let phase = 0;
  let prevPhase = 0;
  let bend = BEND_BASE;
  let lean = 0;
  let time = 0;
  let shownIndex = -1;
  let raf = 0;
  let last = 0;
  let pageVisible = !document.hidden;
  let inView = true;
  let externalActive: boolean | null = null;

  const updateAria = (idx: number) => {
    const project = projects[idx];
    if (!project) return;
    canvas.setAttribute(
      "aria-label",
      `Portfolio reel. Current project: ${project.name}, ${project.category}. ${project.description}`,
    );
    if (live) live.textContent = ariaText(project);
  };

  const update = (dt: number) => {
    if (gallery && !reducedQuery.matches) target += dt * 0.09;
    if (reducedQuery.matches) {
      phase = target;
    } else {
      phase = smoothPhase(phase, target, dt);
    }
    const vel = dt > 0 ? (phase - prevPhase) / dt : 0;
    prevPhase = phase;
    const bendGoal = reducedQuery.matches
      ? BEND_BASE
      : bendTarget(Math.abs(target - phase));
    bend += (bendGoal - bend) * (1 - Math.exp(-10 * dt));
    const leanGoal = reducedQuery.matches ? 0 : leanFromVelocity(vel);
    lean += (leanGoal - lean) * (1 - Math.exp(-9 * dt));
    time += dt;
    for (let i = 0; i < n; i++) {
      const card = cards[i];
      const t = cardTransform(i, phase, layout, n, lean);
      card.mesh.position.set(t.x, t.y, t.z);
      card.mesh.rotation.set(t.rotX, t.rotY, 0);
      card.mesh.scale.setScalar(layout.scale);
      card.mesh.visible = t.visible;
      card.uniforms.uTime.value = time;
      card.uniforms.uBend.value = bend;
      card.uniforms.uRipple.value = reducedQuery.matches ? 0 : RIPPLE;
    }
    renderer.render(scene, camera);
    const idx = modIndex(target, n);
    if (idx !== shownIndex) {
      shownIndex = idx;
      updateAria(idx);
    }
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clampDt((now - last) / 1000);
    last = now;
    update(dt);
  };

  const isRunning = () => pageVisible && inView && externalActive !== false;

  const emitState = () => {
    section.dataset.coilState = isRunning() ? "running" : "paused";
  };

  const start = () => {
    if (raf || !isRunning()) return;
    last = performance.now();
    raf = requestAnimationFrame(tick);
    emitState();
  };

  const stopTick = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    emitState();
  };

  const refreshSize = () => {
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / Math.max(h, 1);
    camera.updateProjectionMatrix();
    layout = computeLayout(window.innerWidth, window.innerHeight);
  };

  const resizeObserver = new ResizeObserver(refreshSize);
  resizeObserver.observe(canvas);

  const onResize = () => refreshSize();
  window.addEventListener("resize", onResize);

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (isRunning()) start();
      else stopTick();
    },
    { threshold: 0, rootMargin: "-48px 0px -48px 0px" },
  );
  observer.observe(section);

  const onVisibility = () => {
    pageVisible = !document.hidden;
    if (pageVisible) start();
    else stopTick();
  };
  document.addEventListener("visibilitychange", onVisibility);

  const onMessage = (e: MessageEvent) => {
    if (e.origin !== window.location.origin) return;
    const data: unknown = e.data;
    if (!data || typeof data !== "object") return;
    const msg = data as { type?: string; active?: boolean };
    if (
      msg.type === "portfolio-reel:active" &&
      typeof msg.active === "boolean"
    ) {
      externalActive = msg.active;
    } else if (msg.type === "still-active") {
      externalActive = true;
    } else {
      return;
    }
    if (isRunning()) start();
    else stopTick();
  };
  window.addEventListener("message", onMessage);

  if (window.parent !== window) {
    try {
      window.parent.postMessage(
        { type: "website-ready", gallery },
        window.location.origin,
      );
    } catch {}
  }

  const onWheel = (e: WheelEvent) => {
    e.preventDefault();
    target += wheelImpulse(e.deltaY, e.deltaX, e.deltaMode);
  };
  section.addEventListener("wheel", onWheel, { passive: false });

  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragBase = 0;

  const releasePointer = (e: PointerEvent) => {
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {}
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragBase = target;
    canvas.setPointerCapture(e.pointerId);
    section.dataset.coilGrabbing = "true";
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    target = dragBase + (-dx + dy) * 0.0036;
  };

  const settle = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    releasePointer(e);
    delete section.dataset.coilGrabbing;
    target = settleTarget(target);
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", settle);
  canvas.addEventListener("pointercancel", settle);

  const onKeyDown = (e: KeyboardEvent) => {
    const key = e.key;
    if (key === "ArrowRight" || key === "ArrowDown" || key === "PageDown") {
      target += 1;
    } else if (key === "ArrowLeft" || key === "ArrowUp" || key === "PageUp") {
      target -= 1;
    } else if (key === "Home") {
      target = homeTarget(target, n);
    } else {
      return;
    }
    e.preventDefault();
  };
  section.addEventListener("keydown", onKeyDown);

  updateAria(0);
  refreshSize();
  start();

  return {
    destroy: () => {
      stopTick();
      resizeObserver.disconnect();
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("message", onMessage);
      section.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", settle);
      canvas.removeEventListener("pointercancel", settle);
      section.removeEventListener("keydown", onKeyDown);
      geometry.dispose();
      for (const card of cards) {
        card.mesh.material.dispose();
        if (card.uniforms.uMap.value) card.uniforms.uMap.value.dispose();
      }
      renderer.dispose();
    },
  };
};
