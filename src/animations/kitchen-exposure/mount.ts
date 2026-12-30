import {
  FLIGHT_MS,
  FLIGHT_SETTLE_MS,
  closeAnnouncement,
  fitRect,
  openAnnouncement,
  pushVector,
  rectCenter,
  tileRotation,
  type KitchenProject,
  type Point,
  type Rect,
} from "./engine";

type Phase = "closed" | "opening" | "open" | "closing";

const readProjects = (section: HTMLElement): KitchenProject[] => {
  const el = section.querySelector<HTMLScriptElement>(
    'script[type="application/json"][data-kitchen-projects]',
  );
  if (!el || !el.textContent) return [];
  try {
    const parsed: unknown = JSON.parse(el.textContent);
    return Array.isArray(parsed) ? (parsed as KitchenProject[]) : [];
  } catch {
    return [];
  }
};

export interface MountResult {
  destroy: () => void;
}

export const mountKitchenExposure = (
  section: HTMLElement,
): MountResult | null => {
  if (section.dataset.kitchenInit) return null;
  section.dataset.kitchenInit = "true";

  const projects = readProjects(section);
  const tiles = [
    ...section.querySelectorAll<HTMLButtonElement>("[data-kitchen-tile]"),
  ];
  const cells = tiles.map((tile) => tile.parentElement as HTMLElement);
  const backdrop = section.querySelector<HTMLElement>(
    "[data-kitchen-backdrop]",
  );
  const lightbox = section.querySelector<HTMLElement>(
    "[data-kitchen-lightbox]",
  );
  const overlayImg = section.querySelector<HTMLImageElement>(
    "[data-kitchen-overlay-img]",
  );
  const closeBtn = section.querySelector<HTMLButtonElement>(
    "[data-kitchen-close]",
  );
  const liveEl = section.querySelector<HTMLElement>("[data-kitchen-live]");

  if (
    projects.length === 0 ||
    tiles.length !== projects.length ||
    !backdrop ||
    !lightbox ||
    !overlayImg ||
    !closeBtn
  ) {
    return null;
  }

  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const reduced = () => reducedQuery.matches;
  const gallery = new URLSearchParams(window.location.search).has("gallery");

  let phase: Phase = "closed";
  let token = 0;
  let activeIndex = -1;
  let timer = 0;

  const clearTimer = () => {
    if (timer) window.clearTimeout(timer);
    timer = 0;
  };

  const setOverlayRect = (rect: Rect, rotation: number) => {
    overlayImg.style.left = `${rect.left}px`;
    overlayImg.style.top = `${rect.top}px`;
    overlayImg.style.width = `${rect.width}px`;
    overlayImg.style.height = `${rect.height}px`;
    overlayImg.style.transform = `rotate(${rotation}deg)`;
  };

  const tileGeometry = (
    index: number,
  ): { rect: Rect; rotation: number; center: Point } => {
    const tile = tiles[index];
    const bounds = tile.getBoundingClientRect();
    const width = tile.offsetWidth;
    const height = tile.offsetHeight;
    const center = rectCenter({
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
    });
    return {
      rect: {
        left: center.x - width / 2,
        top: center.y - height / 2,
        width,
        height,
      },
      rotation: tileRotation(index),
      center,
    };
  };

  const baseCenter = (index: number): Point => {
    const bounds = cells[index].getBoundingClientRect();
    return rectCenter({
      left: bounds.left,
      top: bounds.top,
      width: bounds.width,
      height: bounds.height,
    });
  };

  const applyPushes = (selectedIndex: number) => {
    const origin = baseCenter(selectedIndex);
    tiles.forEach((tile, index) => {
      if (index === selectedIndex) {
        tile.style.setProperty("--push-x", "0px");
        tile.style.setProperty("--push-y", "0px");
        return;
      }
      const vector = pushVector(
        origin,
        baseCenter(index),
        tile.offsetWidth,
        tile.offsetHeight,
      );
      tile.style.setProperty("--push-x", `${vector.x.toFixed(2)}px`);
      tile.style.setProperty("--push-y", `${vector.y.toFixed(2)}px`);
    });
  };

  const clearPushes = () => {
    tiles.forEach((tile) => {
      tile.style.setProperty("--push-x", "0px");
      tile.style.setProperty("--push-y", "0px");
    });
  };

  const resetSelection = () => {
    if (activeIndex >= 0) {
      tiles[activeIndex].removeAttribute("data-selected");
    }
    activeIndex = -1;
    delete section.dataset.kitchenOpen;
    lightbox.hidden = true;
    clearPushes();
  };

  const finishOpen = (myToken: number) => {
    if (myToken !== token || phase !== "opening") return;
    clearTimer();
    phase = "open";
    section.dataset.kitchenState = "open";
  };

  const finishClose = (myToken: number) => {
    if (myToken !== token || phase !== "closing") return;
    clearTimer();
    const index = activeIndex;
    const project = projects[index];
    const tile = tiles[index];
    phase = "closed";
    activeIndex = -1;
    lightbox.hidden = true;
    overlayImg.style.left = "";
    overlayImg.style.top = "";
    overlayImg.style.width = "";
    overlayImg.style.height = "";
    overlayImg.style.transform = "";
    if (tile) tile.removeAttribute("data-selected");
    clearPushes();
    section.dataset.kitchenState = "closed";
    if (project && tile) {
      if (liveEl) {
        liveEl.textContent = closeAnnouncement(project, index, projects.length);
      }
      tile.focus({ preventScroll: true });
    }
  };

  const openTile = (index: number) => {
    if (index < 0 || index >= projects.length) return;
    if ((phase === "open" || phase === "opening") && activeIndex === index) {
      return;
    }
    const myToken = ++token;
    clearTimer();
    if (phase !== "closed") resetSelection();

    const project = projects[index];
    const geometry = tileGeometry(index);
    activeIndex = index;
    phase = "opening";
    section.dataset.kitchenState = "opening";
    tiles[index].setAttribute("data-selected", "true");
    applyPushes(index);
    section.dataset.kitchenOpen = "true";

    overlayImg.src = project.image;
    overlayImg.alt = project.name;
    lightbox.setAttribute("aria-label", `${project.name}, ${project.category}`);
    setOverlayRect(geometry.rect, geometry.rotation);
    lightbox.hidden = false;
    void overlayImg.offsetWidth;

    const target = fitRect(window.innerWidth, window.innerHeight);
    setOverlayRect(target, 0);

    if (liveEl) {
      liveEl.textContent = openAnnouncement(project, index, projects.length);
    }
    closeBtn.focus({ preventScroll: true });

    if (reduced()) {
      finishOpen(myToken);
      return;
    }
    timer = window.setTimeout(
      () => finishOpen(myToken),
      FLIGHT_MS + FLIGHT_SETTLE_MS,
    );
  };

  const closeOverlay = () => {
    if (phase === "closed" || phase === "closing" || activeIndex < 0) return;
    const myToken = ++token;
    clearTimer();
    const geometry = tileGeometry(activeIndex);
    phase = "closing";
    section.dataset.kitchenState = "closing";
    delete section.dataset.kitchenOpen;
    setOverlayRect(geometry.rect, geometry.rotation);

    if (reduced()) {
      finishClose(myToken);
      return;
    }
    timer = window.setTimeout(
      () => finishClose(myToken),
      FLIGHT_MS + FLIGHT_SETTLE_MS,
    );
  };

  const onSectionClick = (event: MouseEvent) => {
    const target = event.target as Element | null;
    if (!target) return;
    const tile = target.closest<HTMLButtonElement>("[data-kitchen-tile]");
    if (tile && section.contains(tile)) {
      const index = Number(tile.dataset.index);
      if (Number.isInteger(index)) openTile(index);
      return;
    }
    if (
      target.closest("[data-kitchen-backdrop]") ||
      target.closest("[data-kitchen-close]")
    ) {
      closeOverlay();
    }
  };

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "Escape") {
      if (phase !== "closed") {
        event.preventDefault();
        closeOverlay();
      }
      return;
    }
    if (event.key === "Tab" && phase !== "closed") {
      event.preventDefault();
      closeBtn.focus({ preventScroll: true });
    }
  };

  const onResize = () => {
    if (phase !== "open") return;
    overlayImg.style.transition = "none";
    setOverlayRect(fitRect(window.innerWidth, window.innerHeight), 0);
    void overlayImg.offsetWidth;
    overlayImg.style.transition = "";
  };

  const onReducedChange = () => {
    if (reduced()) section.dataset.entered = "true";
  };

  const onMessage = (event: MessageEvent) => {
    if (event.origin !== window.location.origin) return;
    const data: unknown = event.data;
    if (!data || typeof data !== "object") return;
    const msg = data as { type?: string; active?: boolean };
    if (msg.type === "kitchen:active" && msg.active === false) {
      closeOverlay();
    } else if (msg.type === "still-active") {
      section.dataset.kitchenActive = "true";
    }
  };

  section.addEventListener("click", onSectionClick);
  document.addEventListener("keydown", onKeyDown);
  window.addEventListener("resize", onResize);
  window.addEventListener("message", onMessage);
  reducedQuery.addEventListener("change", onReducedChange);

  let observer: IntersectionObserver | null = null;
  section.dataset.kitchenReady = "true";
  if (reduced()) {
    section.dataset.entered = "true";
  } else {
    observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          section.dataset.entered = "true";
          observer?.disconnect();
          observer = null;
        }
      },
      { threshold: 0.12 },
    );
    observer.observe(section);
  }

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

  return {
    destroy: () => {
      token++;
      clearTimer();
      observer?.disconnect();
      section.removeEventListener("click", onSectionClick);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("message", onMessage);
      reducedQuery.removeEventListener("change", onReducedChange);
      delete section.dataset.kitchenInit;
    },
  };
};
