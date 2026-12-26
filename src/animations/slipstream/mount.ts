import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import * as THREE from "three";
import {
  CAMERA_FOV,
  CAMERA_WEAVE,
  DRAG_SCROLL_X,
  DRAG_SCROLL_Y,
  FOG_FAR,
  FOG_NEAR,
  LOOK_AHEAD_STOPS,
  MAX_PIXEL_RATIO,
  SCENE_COLOR,
  SCROLL_RANGE,
  SCRUB_SECONDS,
  STOP_STEP,
  TAP_TOLERANCE,
  aheadOfCamera,
  cameraRoll,
  clamp,
  heroIndexAt,
  isPanelInRange,
  panelDimensions,
  panelRestZ,
  panelWorldX,
  panelYaw,
  photoAlt,
  positionLabel,
  progressForHero,
  progressForScroll,
  progressToRail,
  scrollForProgress,
  type SlipstreamPhoto,
} from "./engine";
import { curve } from "./spatial";

gsap.registerPlugin(ScrollTrigger);

interface Panel {
  index: number;
  width: number;
  height: number;
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  material: THREE.MeshBasicMaterial;
  texture: THREE.Texture | null;
  ready: boolean;
}

export interface MountResult {
  destroy: () => void;
}

const readPhotos = (section: HTMLElement): SlipstreamPhoto[] => {
  const el = section.querySelector<HTMLScriptElement>(
    'script[type="application/json"][data-slipstream-photos]',
  );
  if (!el || !el.textContent) return [];
  try {
    const parsed: unknown = JSON.parse(el.textContent);
    return Array.isArray(parsed) ? (parsed as SlipstreamPhoto[]) : [];
  } catch {
    return [];
  }
};

const makeFallbackTexture = (index: number): THREE.CanvasTexture => {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 900;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const hue = (index * 47) % 360;
    const gradient = ctx.createLinearGradient(0, 0, 1200, 900);
    gradient.addColorStop(0, `hsl(${hue}, 28%, 22%)`);
    gradient.addColorStop(1, `hsl(${(hue + 40) % 360}, 22%, 8%)`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1200, 900);
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 2;
    for (let x = -900; x < 1200; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 900);
      ctx.lineTo(x + 900, 0);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
};

export const mountSlipstream = (section: HTMLElement): MountResult | null => {
  if (section.dataset.slipstreamInit) return null;
  section.dataset.slipstreamInit = "true";

  const stage = section.querySelector<HTMLElement>("[data-slipstream-stage]");
  const frameEl = section.querySelector<HTMLElement>("[data-slipstream-frame]");
  const canvas = section.querySelector<HTMLCanvasElement>(
    "[data-slipstream-canvas]",
  );
  const live = section.querySelector<HTMLElement>("[data-slipstream-live]");
  const inspectEl = section.querySelector<HTMLElement>(
    "[data-slipstream-inspect]",
  );
  const inspectImg = section.querySelector<HTMLImageElement>(
    "[data-slipstream-inspect-img]",
  );
  const photos = readPhotos(section);
  const count = photos.length;
  if (
    !stage ||
    !frameEl ||
    !canvas ||
    !live ||
    !inspectEl ||
    !inspectImg ||
    count === 0
  ) {
    delete section.dataset.slipstreamInit;
    return null;
  }

  const dispatchFallback = () => {
    section.dataset.slipstreamFallback = "true";
    window.dispatchEvent(new CustomEvent("slipstream:fallback"));
  };

  const supportsWebGL = () => {
    try {
      const probe = document.createElement("canvas");
      return !!(probe.getContext("webgl2") || probe.getContext("webgl"));
    } catch {
      return false;
    }
  };

  if (!supportsWebGL()) {
    dispatchFallback();
    return {
      destroy: () => {
        delete section.dataset.slipstreamInit;
      },
    };
  }

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: "high-performance",
    });
    if (!renderer.getContext()) throw new Error("WebGL unavailable");
  } catch {
    dispatchFallback();
    return {
      destroy: () => {
        delete section.dataset.slipstreamInit;
      },
    };
  }

  renderer.setPixelRatio(
    Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO),
  );
  renderer.setClearColor(SCENE_COLOR, 1);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(SCENE_COLOR);
  scene.fog = new THREE.Fog(SCENE_COLOR, FOG_NEAR, FOG_FAR);

  const camera = new THREE.PerspectiveCamera(CAMERA_FOV, 4 / 3, 0.1, 90);
  camera.up.set(0, 1, 0);
  const rail = curve(count, CAMERA_WEAVE);
  let stageAspect = 4 / 3;
  const geometry = new THREE.PlaneGeometry(1, 1);
  const loader = new THREE.TextureLoader();
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  const panels: Panel[] = photos.map((photo, index) => {
    const dims = panelDimensions(photo.width, photo.height);
    const material = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      fog: true,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.scale.set(dims.width, dims.height, 1);
    mesh.rotation.y = panelYaw(index);
    mesh.position.set(0, 0, panelRestZ(index));
    mesh.visible = false;
    scene.add(mesh);
    const panel: Panel = {
      index,
      width: dims.width,
      height: dims.height,
      mesh,
      material,
      texture: null,
      ready: false,
    };
    return panel;
  });

  let destroyed = false;
  let readyCount = 0;
  const state = { progress: 0 };
  let dirty = true;

  const attachTexture = (
    panel: Panel,
    texture: THREE.Texture,
    own: boolean,
  ) => {
    if (destroyed) {
      if (own) texture.dispose();
      return;
    }
    if (panel.texture && panel.texture !== texture) panel.texture.dispose();
    panel.texture = texture;
    panel.material.map = texture;
    panel.material.needsUpdate = true;
    panel.ready = true;
    readyCount += 1;
    if (readyCount === 1) frameEl.dataset.slipstreamReady = "true";
    dirty = true;
  };

  panels.forEach((panel) => {
    const photo = photos[panel.index];
    loader.load(
      photo.image,
      (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = maxAnisotropy;
        attachTexture(panel, texture, true);
      },
      undefined,
      () => {
        attachTexture(panel, makeFallbackTexture(panel.index), true);
      },
    );
  });

  let inspecting: number | null = null;
  let currentAriaIndex = -1;
  let raf = 0;
  let inView = true;
  let pageVisible = !document.hidden;
  let externalActive: boolean | null = null;
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = reducedQuery.matches;
  let tween: gsap.core.Tween | null = null;
  let trigger: ScrollTrigger | null = null;

  const active = () => pageVisible && inView && externalActive !== false;

  const emitState = () => {
    if (inspecting !== null) section.dataset.slipstreamState = "inspecting";
    else section.dataset.slipstreamState = active() ? "running" : "paused";
  };

  const tempPos = new THREE.Vector3();
  const tempTarget = new THREE.Vector3();

  const updateAria = (index: number) => {
    const photo = photos[index];
    const alt = photoAlt(index, count, photo.alt);
    canvas.setAttribute("aria-label", alt);
    if (inspecting === null)
      live.textContent = positionLabel(index, count, photo.alt);
  };

  const render = () => {
    dirty = false;
    const railS = progressToRail(state.progress, count);
    const position = rail.pointAt(railS, tempPos);
    camera.position.copy(position);
    const gaze = rail.pointAt(railS + LOOK_AHEAD_STOPS * STOP_STEP, tempTarget);
    camera.lookAt(gaze);
    if (!reduced) camera.rotateZ(cameraRoll(railS));
    camera.updateMatrixWorld();

    for (const panel of panels) {
      const ahead = aheadOfCamera(panel.index, railS);
      const visible = panel.ready && isPanelInRange(ahead);
      panel.mesh.visible = visible;
      if (!visible) continue;
      panel.mesh.position.set(
        panelWorldX(panel.index, railS, panel.width, CAMERA_WEAVE, stageAspect),
        0,
        panelRestZ(panel.index),
      );
      panel.mesh.rotation.set(0, panelYaw(panel.index), 0);
      panel.mesh.updateMatrixWorld();
    }

    if (inspecting === null) renderer.render(scene, camera);

    const index = heroIndexAt(state.progress, count);
    if (index !== currentAriaIndex) {
      currentAriaIndex = index;
      updateAria(index);
    }
  };

  const tick = () => {
    raf = 0;
    if (!active()) {
      emitState();
      return;
    }
    if (dirty) render();
    raf = requestAnimationFrame(tick);
  };

  const ensureLoop = () => {
    if (!raf && active()) raf = requestAnimationFrame(tick);
  };

  const stopLoop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const refreshLoop = () => {
    if (active()) {
      dirty = true;
      ensureLoop();
    } else {
      stopLoop();
    }
    emitState();
  };

  const refreshSize = () => {
    const width = Math.max(1, Math.round(frameEl.clientWidth));
    const height = Math.max(1, Math.round(frameEl.clientHeight));
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO),
    );
    renderer.setSize(width, height, false);
    stageAspect = width / height;
    camera.aspect = stageAspect;
    camera.updateProjectionMatrix();
    dirty = true;
    if (active()) {
      ensureLoop();
    }
  };

  const destroyScroll = () => {
    if (trigger) {
      trigger.kill(true);
      trigger = null;
    }
    if (tween) {
      tween.kill();
      tween = null;
    }
  };

  const setupScroll = () => {
    destroyScroll();
    tween = gsap.to(state, {
      progress: 1,
      ease: "none",
      onUpdate: () => {
        dirty = true;
      },
      scrollTrigger: {
        trigger: stage,
        start: "top top",
        end: `+=${SCROLL_RANGE}`,
        pin: true,
        scrub: reduced ? true : SCRUB_SECONDS,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: (self) => {
          state.progress = self.progress;
          dirty = true;
          if (active()) ensureLoop();
        },
        onUpdate: () => {
          dirty = true;
        },
      },
    });
    trigger = tween.scrollTrigger ?? null;
  };

  const bounds = () => {
    const start = trigger ? trigger.start : 0;
    const end = trigger ? trigger.end : SCROLL_RANGE;
    return { start, end, range: Math.max(end - start, 1) };
  };

  const onReducedChange = (event: MediaQueryListEvent) => {
    reduced = event.matches;
    const keep = state.progress;
    const scrollY = window.scrollY;
    setupScroll();
    window.scrollTo(0, scrollY);
    ScrollTrigger.refresh();
    state.progress = keep;
    dirty = true;
    if (active()) ensureLoop();
  };

  const onVisibility = () => {
    pageVisible = !document.hidden;
    refreshLoop();
  };

  const onResize = () => refreshSize();

  const resizeObserver = new ResizeObserver(() => refreshSize());
  resizeObserver.observe(frameEl);

  const visibilityObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[entries.length - 1];
      if (entry) inView = entry.isIntersecting;
      refreshLoop();
    },
    { rootMargin: "0px" },
  );
  visibilityObserver.observe(stage);

  const openInspect = (panel: Panel) => {
    if (inspecting !== null) return;
    inspecting = panel.index;
    inspectImg.src = photos[panel.index].image;
    inspectImg.alt = photoAlt(panel.index, count, photos[panel.index].alt);
    inspectEl.hidden = false;
    inspectEl.dataset.slipstreamActive = String(panel.index);
    frameEl.dataset.slipstreamInspecting = "true";
    live.textContent = `${positionLabel(panel.index, count, photos[panel.index].alt)} Inspecting the full photograph. Select again to return.`;
    inspectEl.focus({ preventScroll: true });
    dirty = true;
    emitState();
  };

  const closeInspect = () => {
    if (inspecting === null) return;
    inspecting = null;
    inspectEl.hidden = true;
    delete inspectEl.dataset.slipstreamActive;
    delete frameEl.dataset.slipstreamInspecting;
    updateAria(currentAriaIndex >= 0 ? currentAriaIndex : 0);
    stage.focus({ preventScroll: true });
    dirty = true;
    if (active()) ensureLoop();
    emitState();
  };

  const onInspectPointerDown = (event: PointerEvent) => {
    if (inspecting === null) return;
    event.preventDefault();
    closeInspect();
  };
  const onInspectKeyDown = (event: KeyboardEvent) => {
    if (inspecting === null) return;
    event.stopPropagation();
    if (event.key === "Escape" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      closeInspect();
      return;
    }
    if (event.key === "Tab") {
      event.preventDefault();
      return;
    }
    if (
      event.key === "ArrowLeft" ||
      event.key === "ArrowRight" ||
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.key === "PageUp" ||
      event.key === "PageDown" ||
      event.key === "Home" ||
      event.key === "End"
    ) {
      event.preventDefault();
    }
  };
  const onInspectWheel = (event: WheelEvent) => {
    if (inspecting !== null) event.preventDefault();
  };
  const onInspectTouchMove = (event: TouchEvent) => {
    if (inspecting !== null) event.preventDefault();
  };
  inspectEl.addEventListener("pointerdown", onInspectPointerDown);
  inspectEl.addEventListener("keydown", onInspectKeyDown);
  inspectEl.addEventListener("wheel", onInspectWheel, { passive: false });
  inspectEl.addEventListener("touchmove", onInspectTouchMove, {
    passive: false,
  });

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();

  const pickPanel = (clientX: number, clientY: number): Panel | null => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    pointerNdc.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -(((clientY - rect.top) / rect.height) * 2 - 1),
    );
    camera.updateMatrixWorld();
    raycaster.setFromCamera(pointerNdc, camera);
    const visibleMeshes = panels
      .filter((panel) => panel.mesh.visible)
      .map((panel) => panel.mesh);
    if (visibleMeshes.length === 0) return null;
    const hits = raycaster.intersectObjects(visibleMeshes, false);
    if (hits.length === 0) return null;
    return panels.find((panel) => panel.mesh === hits[0].object) ?? null;
  };

  let pointerId: number | null = null;
  let pointerType = "";
  let downX = 0;
  let downY = 0;
  let startScroll = 0;
  let pointerTime = 0;
  let moved = false;

  const onPointerDown = (event: PointerEvent) => {
    if (inspecting !== null || pointerId !== null) return;
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointerId = event.pointerId;
    pointerType = event.pointerType;
    downX = event.clientX;
    downY = event.clientY;
    startScroll = window.scrollY;
    pointerTime = performance.now();
    moved = false;
    if (pointerType === "mouse") event.preventDefault();
    try {
      canvas.setPointerCapture(event.pointerId);
    } catch {}
  };

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerId !== pointerId) return;
    const dx = event.clientX - downX;
    const dy = event.clientY - downY;
    if (!moved && Math.hypot(dx, dy) > TAP_TOLERANCE) {
      moved = true;
      frameEl.dataset.slipstreamDragging = "true";
    }
    if (!moved) return;
    const vertical = pointerType === "mouse" ? dy * DRAG_SCROLL_Y : 0;
    const delta = -(dx * DRAG_SCROLL_X + vertical);
    const { start, end } = bounds();
    window.scrollTo(0, clamp(startScroll + delta, start, end));
  };

  const endPointer = (event: PointerEvent, cancelled: boolean) => {
    if (event.pointerId !== pointerId) return;
    pointerId = null;
    delete frameEl.dataset.slipstreamDragging;
    try {
      canvas.releasePointerCapture(event.pointerId);
    } catch {}
    if (cancelled || moved) return;
    const dx = event.clientX - downX;
    const dy = event.clientY - downY;
    const elapsed = performance.now() - pointerTime;
    if (Math.hypot(dx, dy) <= TAP_TOLERANCE && elapsed < 700) {
      const panel = pickPanel(event.clientX, event.clientY);
      if (panel) openInspect(panel);
    }
  };

  const onPointerUp = (event: PointerEvent) => endPointer(event, false);
  const onPointerCancel = (event: PointerEvent) => endPointer(event, true);

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);

  const onStageKeyDown = (event: KeyboardEvent) => {
    if (inspecting !== null) return;
    const hero = heroIndexAt(state.progress, count);
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const panel = panels[hero];
      if (panel) openInspect(panel);
      return;
    }
    let target: number | null = null;
    if (
      event.key === "ArrowRight" ||
      event.key === "ArrowDown" ||
      event.key === "PageDown"
    ) {
      target = Math.min(hero + 1, count - 1);
    } else if (
      event.key === "ArrowLeft" ||
      event.key === "ArrowUp" ||
      event.key === "PageUp"
    ) {
      target = Math.max(hero - 1, 0);
    } else if (event.key === "Home") {
      target = 0;
    } else if (event.key === "End") {
      target = count - 1;
    }
    if (target === null) return;
    event.preventDefault();
    const { start, range } = bounds();
    const top = scrollForProgress(progressForHero(target, count), start, range);
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  };
  stage.addEventListener("keydown", onStageKeyDown);

  const onMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    const data: unknown = event.data;
    if (!data || typeof data !== "object") return;
    const message = data as { type?: unknown; active?: unknown };
    if (
      message.type === "slipstream:active" &&
      typeof message.active === "boolean"
    ) {
      externalActive = message.active;
    } else if (message.type === "still-active") {
      externalActive = true;
    } else {
      return;
    }
    refreshLoop();
  };
  window.addEventListener("message", onMessage);

  const onContextLost = (event: Event) => {
    event.preventDefault();
    destroyScroll();
    stopLoop();
    dispatchFallback();
  };
  canvas.addEventListener("webglcontextlost", onContextLost);

  window.addEventListener("resize", onResize);
  document.addEventListener("visibilitychange", onVisibility);
  reducedQuery.addEventListener("change", onReducedChange);

  if (window.parent !== window) {
    try {
      window.parent.postMessage(
        {
          type: "website-ready",
          gallery: new URLSearchParams(window.location.search).has("gallery"),
        },
        "*",
      );
    } catch {}
  }

  const stageTop = stage.getBoundingClientRect().top + window.scrollY;
  state.progress = progressForScroll(window.scrollY, stageTop);
  setupScroll();
  refreshSize();
  ScrollTrigger.refresh();
  emitState();
  ensureLoop();

  const destroy = () => {
    if (destroyed) return;
    destroyed = true;
    destroyScroll();
    stopLoop();
    resizeObserver.disconnect();
    visibilityObserver.disconnect();
    window.removeEventListener("resize", onResize);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("message", onMessage);
    reducedQuery.removeEventListener("change", onReducedChange);
    inspectEl.removeEventListener("pointerdown", onInspectPointerDown);
    inspectEl.removeEventListener("keydown", onInspectKeyDown);
    inspectEl.removeEventListener("wheel", onInspectWheel);
    inspectEl.removeEventListener("touchmove", onInspectTouchMove);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", onPointerUp);
    canvas.removeEventListener("pointercancel", onPointerCancel);
    stage.removeEventListener("keydown", onStageKeyDown);
    canvas.removeEventListener("webglcontextlost", onContextLost);
    for (const panel of panels) {
      panel.texture?.dispose();
      panel.material.dispose();
    }
    geometry.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    inspectEl.hidden = true;
    delete inspectEl.dataset.slipstreamActive;
    delete frameEl.dataset.slipstreamInspecting;
    delete frameEl.dataset.slipstreamDragging;
    delete frameEl.dataset.slipstreamReady;
    delete section.dataset.slipstreamState;
    delete section.dataset.slipstreamInit;
  };

  return { destroy };
};
