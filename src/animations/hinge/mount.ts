import * as THREE from "three";
import {
  ariaText,
  buildProjectCanvas,
  CAM_FOV,
  CAM_FAR,
  CAM_NEAR,
  clampDt,
  COLS,
  counterText,
  dampValue,
  dragTarget,
  DRAG_THRESHOLD,
  fitDistance,
  HEMI_GROUND,
  HEMI_INTENSITY,
  HEMI_SKY,
  homeTarget,
  HOVER_LIFT,
  KEY_INTENSITY,
  KEY_POSITION,
  mod,
  modIndex,
  OMEGA_DRAG,
  OMEGA_IDLE,
  ROWS,
  settledSpring,
  SIDE_COLOR,
  SIDE_METALNESS,
  SIDE_ROUGHNESS,
  SNAP_IDLE_MS,
  snapTarget,
  stepSpring,
  TILE_D,
  TILE_H,
  TILE_W,
  tileCenter,
  tileTransition,
  wallRotation,
  wheelStep,
  type HingeProject,
} from "./engine";

interface HingeTileRecord {
  mesh: THREE.Mesh<THREE.BoxGeometry, THREE.Material[]>;
  front: THREE.MeshBasicMaterial;
  back: THREE.MeshBasicMaterial;
  col: number;
  row: number;
}

const readProjects = (section: HTMLElement): HingeProject[] => {
  const el = section.querySelector<HTMLScriptElement>(
    'script[type="application/json"][data-hinge-projects]',
  );
  if (!el || !el.textContent) return [];
  try {
    const parsed: unknown = JSON.parse(el.textContent);
    return Array.isArray(parsed) ? (parsed as HingeProject[]) : [];
  } catch {
    return [];
  }
};

const sameOriginAsset = (src: string): string => {
  try {
    return new URL(src, window.location.href).href;
  } catch {
    return src;
  }
};

const cropTileUVs = (geometry: THREE.BoxGeometry, col: number, row: number) => {
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let i = 16; i < 24; i++) {
    const u = uv.getX(i);
    const v = uv.getY(i);
    uv.setXY(i, (u + col) / COLS, (v + (ROWS - 1 - row)) / ROWS);
  }
  uv.needsUpdate = true;
};

export interface MountResult {
  destroy: () => void;
}

export const mountHinge = (section: HTMLElement): MountResult | null => {
  if (section.dataset.hingeInit) return null;
  section.dataset.hingeInit = "true";

  const canvas = section.querySelector<HTMLCanvasElement>(
    "[data-hinge-canvas]",
  );
  const nameEl = section.querySelector<HTMLElement>("[data-hinge-name]");
  const counterEl = section.querySelector<HTMLElement>("[data-hinge-counter]");
  const liveEl = section.querySelector<HTMLElement>("[data-hinge-live]");
  const hintEl = section.querySelector<HTMLElement>("[data-hinge-hint]");
  const prevBtn = section.querySelector<HTMLButtonElement>("[data-hinge-prev]");
  const nextBtn = section.querySelector<HTMLButtonElement>("[data-hinge-next]");
  const playBtn = section.querySelector<HTMLButtonElement>("[data-hinge-play]");
  const fallbackBox = section.querySelector<HTMLElement>(
    "[data-hinge-fallback]",
  );
  const fallbackImg = fallbackBox?.querySelector<HTMLImageElement>(
    "[data-hinge-fallback-img]",
  );
  const fallbackName = fallbackBox?.querySelector<HTMLElement>(
    "[data-hinge-fallback-name]",
  );

  const projects = readProjects(section);
  const n = projects.length;
  if (!canvas || n === 0) return null;

  const gallery = new URLSearchParams(window.location.search).has("gallery");
  if (gallery && hintEl) hintEl.style.display = "none";

  fallbackImg?.addEventListener("error", () => {
    if (fallbackImg.dataset.hingeArt === "true") return;
    fallbackImg.dataset.hingeArt = "true";
    const idxShown = shownIdx >= 0 ? shownIdx : 0;
    const art = buildProjectCanvas(projects[idxShown], idxShown, document);
    if (art) fallbackImg.src = art.toDataURL("image/webp");
  });

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => reducedQuery.matches;

  const disposables: Array<{ dispose: () => void }> = [];
  const track = <T extends { dispose: () => void }>(item: T): T => {
    disposables.push(item);
    return item;
  };

  let raf = 0;
  let last = 0;
  let lastInputAt = performance.now();
  let paused = false;
  let pageVisible = !document.hidden;
  let inView = true;
  let externalActive: boolean | null = null;
  let target = 0;
  let phase = 0;
  let velocity = 0;
  let currentBase = 0;
  let shownIdx = -1;
  let entryEased = 0;
  let hoverEase = 0;
  let hoverIdx = -1;
  let pointerX = 0;
  let pointerY = 0;
  let pointerTargetX = 0;
  let pointerTargetY = 0;
  let dragging = false;
  let dragStarted = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartPhase = 0;
  let pointerActive = false;
  let fallbackMode = false;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAM_FOV, 1, CAM_NEAR, CAM_FAR);
  const wallGroup = new THREE.Group();
  scene.add(wallGroup);

  const hemisphere = new THREE.HemisphereLight(
    HEMI_SKY,
    HEMI_GROUND,
    HEMI_INTENSITY,
  );
  const keyLight = new THREE.DirectionalLight(KEY_INTENSITY);
  keyLight.position.set(KEY_POSITION[0], KEY_POSITION[1], KEY_POSITION[2]);
  scene.add(hemisphere, keyLight);

  const sideMaterial = track(
    new THREE.MeshStandardMaterial({
      color: SIDE_COLOR,
      roughness: SIDE_ROUGHNESS,
      metalness: SIDE_METALNESS,
    }),
  );
  const sideMaterials = [
    sideMaterial,
    sideMaterial,
    sideMaterial,
    sideMaterial,
  ];

  const tiles: HingeTileRecord[] = [];
  for (let col = 0; col < COLS; col++) {
    for (let row = 0; row < ROWS; row++) {
      const geometry = track(new THREE.BoxGeometry(TILE_W, TILE_H, TILE_D));
      cropTileUVs(geometry, col, row);
      const front = track(
        new THREE.MeshBasicMaterial({ map: null, visible: false }),
      );
      const back = track(
        new THREE.MeshBasicMaterial({ map: null, visible: false }),
      );
      const mesh = new THREE.Mesh(geometry, [
        sideMaterials[0],
        sideMaterials[1],
        sideMaterials[2],
        sideMaterials[3],
        front,
        back,
      ]);
      const center = tileCenter(col, row);
      mesh.position.set(center.x, center.y, 0);
      wallGroup.add(mesh);
      tiles.push({ mesh, front, back, col, row });
    }
  }

  const textures: Array<THREE.Texture | null> = new Array(n).fill(null);
  let coversApplied = -1;
  const allTexturesReady = () => textures.every((t) => t !== null);

  const assignMap = (mate: THREE.MeshBasicMaterial, tex: THREE.Texture) => {
    const first = mate.map === null;
    mate.map = tex;
    mate.visible = true;
    if (first) mate.needsUpdate = true;
  };

  const applyCovers = (base: number) => {
    if (fallbackMode || !allTexturesReady()) return;
    if (coversApplied === base) return;
    coversApplied = base;
    const frontIdx = mod(base, n);
    const backIdx = mod(base + 1, n);
    for (const tile of tiles) {
      assignMap(tile.front, textures[frontIdx] as THREE.Texture);
      assignMap(tile.back, textures[backIdx] as THREE.Texture);
    }
  };

  const onTextureSettled = () => applyCovers(currentBase);

  const tryCreateRenderer = (): THREE.WebGLRenderer | null => {
    try {
      const candidate = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
      if (candidate.getContext()) {
        disposables.push(candidate);
        return candidate;
      }
      candidate.dispose();
    } catch {
      return null;
    }
    return null;
  };

  const renderer = tryCreateRenderer();
  if (renderer) {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);
  } else {
    fallbackMode = true;
    canvas.setAttribute("hidden", "");
    if (hintEl) hintEl.style.display = "none";
    if (fallbackBox) fallbackBox.removeAttribute("hidden");
  }

  if (!fallbackMode) {
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    projects.forEach((project, i) => {
      loader.load(
        sameOriginAsset(project.image),
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = 4;
          textures[i] = track(tex);
          onTextureSettled();
        },
        undefined,
        () => {
          const art = buildProjectCanvas(project, i, document);
          if (art) {
            const tex = track(new THREE.CanvasTexture(art));
            tex.colorSpace = THREE.SRGBColorSpace;
            textures[i] = tex;
            onTextureSettled();
          }
        },
      );
    });
  }

  const refreshSize = () => {
    if (!renderer) return;
    const w = canvas.clientWidth || window.innerWidth;
    const h = canvas.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    const aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    camera.position.set(0, 0, fitDistance(aspect));
    camera.updateProjectionMatrix();
  };

  const updateDomIndex = (idx: number) => {
    const project = projects[idx];
    if (!project) return;
    if (nameEl) nameEl.textContent = project.name;
    if (counterEl) counterEl.textContent = counterText(idx, n);
    canvas.setAttribute(
      "aria-label",
      `Interactive folding portfolio wall. ${ariaText(project, idx, n)}`,
    );
    if (liveEl) liveEl.textContent = ariaText(project, idx, n);
    if (fallbackName) {
      fallbackName.textContent = `${project.name} — ${project.category}`;
    }
    if (fallbackImg) {
      if (fallbackImg.dataset.hingeArt === "true") {
        const art = buildProjectCanvas(project, idx, document);
        if (art) fallbackImg.src = art.toDataURL("image/webp");
      } else {
        fallbackImg.src = project.image;
      }
    }
  };

  const isRunning = () =>
    pageVisible && inView && externalActive !== false && !paused;

  const emitState = () => {
    section.dataset.hingeState = isRunning() ? "running" : "paused";
  };

  const update = (dt: number, now: number): boolean => {
    let settling = false;

    if (fallbackMode && entryEased === 0) entryEased = 1;

    if (reduced()) {
      entryEased = 1;
    } else if (entryEased < 1) {
      entryEased = Math.min(1, entryEased + dt / 0.67);
      settling = true;
    }
    const entryS = entryEased * entryEased * (3 - 2 * entryEased);

    if (!dragging && !gallery && now - lastInputAt > SNAP_IDLE_MS) {
      const snapped = snapTarget(target);
      if (snapped !== target) {
        target = snapped;
        if (reduced()) phase = target;
      }
    }

    pointerX = dampValue(pointerX, pointerTargetX, dt, 8);
    pointerY = dampValue(pointerY, pointerTargetY, dt, 8);
    if (
      Math.abs(pointerX - pointerTargetX) > 0.0005 ||
      Math.abs(pointerY - pointerTargetY) > 0.0005
    ) {
      settling = true;
    }

    if (gallery && !reduced()) {
      target += dt * 0.09;
      settling = true;
    }

    if (reduced()) {
      const flat = snapTarget(target);
      if (phase !== flat) {
        phase = flat;
        settling = true;
      }
      velocity = 0;
    } else {
      const omega = dragging ? OMEGA_DRAG : OMEGA_IDLE;
      const windowed = dragging || gallery;
      const s = stepSpring(phase, target, velocity, dt, omega, !windowed);
      phase = s.phase;
      velocity = s.velocity;
      if (!settledSpring(phase, target, velocity)) settling = true;
    }

    const base = Math.floor(phase);
    if (base !== currentBase) {
      currentBase = base;
      applyCovers(currentBase);
    }

    let nextHover = -1;
    if (!dragging && !reduced() && pointerActive && renderer) {
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(
        tiles.map((tile) => tile.mesh),
        false,
      );
      if (hits.length > 0) {
        const hit = hits[0].object as THREE.Mesh;
        const found = tiles.find((tile) => tile.mesh === hit);
        if (found) nextHover = tiles.indexOf(found);
      }
    }
    if (nextHover !== hoverIdx) {
      hoverIdx = nextHover;
      settling = true;
    }
    const hoverGoal = nextHover >= 0 ? 1 : 0;
    const prevHoverEase = hoverEase;
    hoverEase = dampValue(hoverEase, hoverGoal, dt, OMEGA_IDLE);
    if (Math.abs(hoverEase - prevHoverEase) > 0.001) settling = true;

    const fraction = phase - Math.floor(phase);
    for (const tile of tiles) {
      const pose = tileTransition(fraction, tile.col, tile.row);
      const center = tileCenter(tile.col, tile.row);
      const idxFlat = tile.col * ROWS + tile.row;
      const lift = hoverIdx === idxFlat ? HOVER_LIFT * hoverEase : 0;
      const tiltX = hoverIdx === idxFlat ? 0.05 * hoverEase : 0;
      const tiltZ = hoverIdx === idxFlat ? 0.03 * hoverEase : 0;
      tile.mesh.position.set(
        center.x + pose.offsetX,
        center.y + pose.offsetY,
        pose.z + lift,
      );
      tile.mesh.rotation.set(pose.rotX + tiltX, pose.rotY, tiltZ);
    }

    const wallRot = wallRotation(pointerX, pointerY);
    wallGroup.rotation.set(wallRot.x, wallRot.y, wallRot.z);
    wallGroup.scale.setScalar(0.9 + 0.1 * entryS);
    wallGroup.position.y = -0.35 + 0.35 * entryS;

    if (renderer) renderer.render(scene, camera);

    const idx = modIndex(target, n);
    if (idx !== shownIdx) {
      shownIdx = idx;
      updateDomIndex(idx);
    }
    return settling;
  };

  const tick = (now: number) => {
    raf = requestAnimationFrame(tick);
    const dt = clampDt((now - last) / 1000);
    last = now;
    const settling = update(dt, now);
    if (!settling) stopTick();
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

  const kick = () => {
    if (isRunning()) start();
    else stopTick();
  };

  const navigate = (delta: number) => {
    target = Math.round(target) + delta;
    lastInputAt = performance.now();
    updateDomIndex(modIndex(target, n));
    if (reduced()) phase = target;
    kick();
  };

  const goHome = () => {
    target = homeTarget(target, n);
    lastInputAt = performance.now();
    updateDomIndex(modIndex(target, n));
    if (reduced()) phase = target;
    kick();
  };

  const setPaused = (next: boolean) => {
    paused = next;
    if (playBtn) {
      playBtn.setAttribute("aria-pressed", paused ? "true" : "false");
      playBtn.setAttribute(
        "aria-label",
        paused ? "Play animation" : "Pause animation",
      );
      playBtn.dataset.hingePaused = paused ? "true" : "false";
    }
    kick();
  };

  const onPrevClick = () => navigate(-1);
  const onNextClick = () => navigate(1);
  const onPlayClick = () => setPaused(!paused);
  prevBtn?.addEventListener("click", onPrevClick);
  nextBtn?.addEventListener("click", onNextClick);
  playBtn?.addEventListener("click", onPlayClick);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      navigate(1);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      navigate(-1);
    } else if (e.key === "Home") {
      e.preventDefault();
      goHome();
    }
  };
  section.addEventListener("keydown", onKeyDown);

  const onWheel = (e: WheelEvent) => {
    if (paused) return;
    e.preventDefault();
    target += wheelStep(e.deltaY, e.deltaX, e.deltaMode);
    lastInputAt = performance.now();
    kick();
  };
  section.addEventListener("wheel", onWheel, { passive: false });

  const raycaster = new THREE.Raycaster();
  const pointerNdc = new THREE.Vector2();
  let pointerRect: DOMRect | null = null;

  const updateNdc = (e: PointerEvent) => {
    pointerRect = canvas.getBoundingClientRect();
    const w = Math.max(pointerRect.width, 1);
    const h = Math.max(pointerRect.height, 1);
    pointerNdc.set(
      ((e.clientX - pointerRect.left) / w) * 2 - 1,
      -((e.clientY - pointerRect.top) / h) * 2 + 1,
    );
  };

  const onPointerMove = (e: PointerEvent) => {
    updateNdc(e);
    pointerTargetX = pointerNdc.x;
    pointerTargetY = pointerNdc.y;
    pointerActive = true;
    if (!dragStarted) {
      lastInputAt = performance.now();
      kick();
      return;
    }
    const rect = pointerRect as DOMRect;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (!dragging) {
      if (Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
      dragging = true;
      canvas.setPointerCapture(e.pointerId);
      section.dataset.hingeGrabbing = "true";
    }
    lastInputAt = performance.now();
    if (reduced()) {
      target = snapTarget(
        dragTarget(dragStartPhase, dx, dy, rect.width, rect.height),
      );
      phase = target;
    } else {
      target = dragTarget(dragStartPhase, dx, dy, rect.width, rect.height);
    }
    kick();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!e.isPrimary || paused) return;
    updateNdc(e);
    dragging = false;
    dragStarted = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    dragStartPhase = target;
    lastInputAt = performance.now();
    kick();
  };

  const releasePointer = (e: PointerEvent) => {
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {
      void 0;
    }
  };

  const onPointerUp = (e: PointerEvent) => {
    if (!dragStarted) return;
    releasePointer(e);
    delete section.dataset.hingeGrabbing;
    if (dragging) {
      dragging = false;
      dragStarted = false;
      target = snapTarget(target);
      lastInputAt = performance.now();
      kick();
      return;
    }
    dragStarted = false;
    if (!paused) navigate(1);
  };

  const onPointerCancel = (e: PointerEvent) => {
    if (!dragStarted) return;
    releasePointer(e);
    delete section.dataset.hingeGrabbing;
    dragging = false;
    dragStarted = false;
    target = snapTarget(target);
    lastInputAt = performance.now();
    kick();
  };

  const onPointerLeave = () => {
    pointerActive = false;
    kick();
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerCancel);
  canvas.addEventListener("pointerleave", onPointerLeave);

  const onReducedChange = () => {
    if (reduced()) {
      phase = snapTarget(target);
      hoverIdx = -1;
    }
    kick();
  };
  reducedQuery.addEventListener("change", onReducedChange);

  const resizeObserver = new ResizeObserver(refreshSize);
  resizeObserver.observe(canvas);

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      kick();
    },
    { threshold: 0, rootMargin: "-48px 0px -48px 0px" },
  );
  observer.observe(section);

  const onVisibility = () => {
    pageVisible = !document.hidden;
    kick();
  };
  document.addEventListener("visibilitychange", onVisibility);

  const onMessage = (e: MessageEvent) => {
    if (e.origin !== window.location.origin) return;
    const data: unknown = e.data;
    if (!data || typeof data !== "object") return;
    const msg = data as { type?: string; active?: boolean };
    if (msg.type === "hinge:active" && typeof msg.active === "boolean") {
      externalActive = msg.active;
    } else if (msg.type === "still-active") {
      externalActive = true;
    } else {
      return;
    }
    kick();
  };
  window.addEventListener("message", onMessage);

  if (window.parent !== window) {
    try {
      window.parent.postMessage(
        { type: "website-ready", gallery },
        window.location.origin,
      );
    } catch {
      void 0;
    }
  }

  updateDomIndex(0);
  applyCovers(0);
  refreshSize();
  kick();

  return {
    destroy: () => {
      stopTick();
      resizeObserver.disconnect();
      observer.disconnect();
      section.removeEventListener("keydown", onKeyDown);
      section.removeEventListener("wheel", onWheel);
      prevBtn?.removeEventListener("click", onPrevClick);
      nextBtn?.removeEventListener("click", onNextClick);
      playBtn?.removeEventListener("click", onPlayClick);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerCancel);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("message", onMessage);
      reducedQuery.removeEventListener("change", onReducedChange);
      for (const item of disposables) item.dispose();
    },
  };
};
