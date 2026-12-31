import {
  STRIP_COUNT,
  TURN_DURATION_MS,
  clamp,
  easeInOutCubic,
  projectStrips,
  shouldCommitTurn,
  type TurnDirection,
} from "./engine";

interface StorySpread {
  images: { src: string; alt: string }[];
  chapter: string;
  heading: string;
  passage: string;
}

interface FerryMount {
  destroy: () => void;
}

interface ActiveTurn {
  from: number;
  to: number;
  direction: TurnDirection;
  progress: number;
}

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  direction: TurnDirection | null;
}

const makePicture = (spread: StorySpread): HTMLElement => {
  const figure = document.createElement("figure");
  figure.className = "last-ferry-picture";
  const pair = document.createElement("div");
  pair.className = "last-ferry-photo-pair";
  for (const photo of spread.images) {
    const image = document.createElement("img");
    image.src = photo.src;
    image.alt = photo.alt;
    image.draggable = false;
    pair.append(image);
  }
  figure.append(pair);
  return figure;
};

const makeCopy = (spread: StorySpread): HTMLElement => {
  const article = document.createElement("article");
  article.className = "last-ferry-copy";
  const chapter = document.createElement("p");
  chapter.className = "last-ferry-chapter";
  chapter.textContent = spread.chapter;
  const heading = document.createElement("h2");
  heading.textContent = spread.heading;
  const passage = document.createElement("p");
  passage.className = "last-ferry-passage";
  passage.textContent = spread.passage;
  article.append(chapter, heading, passage);
  return article;
};

const fillPage = (
  page: HTMLElement,
  spread: StorySpread,
  type: "picture" | "copy",
): void => {
  const content = type === "picture" ? makePicture(spread) : makeCopy(spread);
  page.replaceChildren(...content.childNodes);
};

const makeSpreadContent = (
  spread: StorySpread,
  sliceIndex: number,
): HTMLElement => {
  const content = document.createElement("div");
  content.className = "last-ferry-face-content";
  content.dataset.sliceIndex = String(sliceIndex);
  content.dataset.mobile = "true";
  content.style.left = `${-sliceIndex * 100}%`;
  const fullSpread = document.createElement("div");
  fullSpread.className = "last-ferry-mobile-spread";
  fullSpread.append(makePicture(spread), makeCopy(spread));
  content.append(fullSpread);
  return content;
};

const makeLeafContent = (
  spread: StorySpread,
  type: "picture" | "copy",
  sliceIndex: number,
): HTMLElement => {
  const content = document.createElement("div");
  content.className = "last-ferry-face-content";
  content.dataset.sliceIndex = String(sliceIndex);
  content.style.left = `${-sliceIndex * 100}%`;
  content.append(type === "picture" ? makePicture(spread) : makeCopy(spread));
  return content;
};

export const mountLastFerry = (root: HTMLElement): FerryMount | null => {
  const book = root.querySelector<HTMLElement>("[data-ferry-book]");
  const leftPage = root.querySelector<HTMLElement>("[data-page-left]");
  const rightPage = root.querySelector<HTMLElement>("[data-page-right]");
  const turnLayer = root.querySelector<HTMLElement>("[data-ferry-turn]");
  const stripContainer = root.querySelector<HTMLElement>("[data-ferry-strips]");
  const currentCount = root.querySelector<HTMLElement>("[data-ferry-current]");
  const previousButton = root.querySelector<HTMLButtonElement>(
    "[data-ferry-previous]",
  );
  const nextButton = root.querySelector<HTMLButtonElement>("[data-ferry-next]");
  const spreadsElement = root.querySelector<HTMLScriptElement>(
    "[data-ferry-spreads]",
  );

  if (
    !book ||
    !leftPage ||
    !rightPage ||
    !turnLayer ||
    !stripContainer ||
    !currentCount ||
    !previousButton ||
    !nextButton ||
    !spreadsElement
  ) {
    return null;
  }

  const spreads = JSON.parse(
    spreadsElement.textContent ?? "[]",
  ) as StorySpread[];
  if (spreads.length < 2) return null;

  const abortController = new AbortController();
  const { signal } = abortController;
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  let index = 0;
  let activeTurn: ActiveTurn | null = null;
  let drag: DragState | null = null;
  let raf = 0;
  let destroyed = false;

  const updateControls = () => {
    currentCount.textContent = String(index + 1);
    previousButton.disabled = index === 0 || activeTurn !== null;
    nextButton.disabled = index === spreads.length - 1 || activeTurn !== null;
    book.dataset.spreadIndex = String(index);
  };

  const renderUnderlay = (leftIndex: number, rightIndex: number) => {
    fillPage(leftPage, spreads[leftIndex], "picture");
    fillPage(rightPage, spreads[rightIndex], "copy");
  };

  const configureTurn = (
    from: number,
    to: number,
    direction: TurnDirection,
    mobile: boolean,
  ) => {
    const source = spreads[from];
    const destination = spreads[to];
    turnLayer.hidden = false;
    turnLayer.dataset.direction = direction === 1 ? "next" : "previous";
    stripContainer.replaceChildren();

    const frontType = direction === 1 ? "copy" : "picture";
    const backType = direction === 1 ? "picture" : "copy";
    const frontStory = source;
    const backStory = destination;

    for (let stripIndex = 0; stripIndex < STRIP_COUNT; stripIndex += 1) {
      const strip = document.createElement("div");
      strip.className = "last-ferry-strip";
      strip.dataset.direction = direction === 1 ? "next" : "previous";
      strip.dataset.stripIndex = String(stripIndex);

      const front = document.createElement("div");
      front.className = "last-ferry-face last-ferry-face-front";
      const back = document.createElement("div");
      back.className = "last-ferry-face last-ferry-face-back";
      const mirroredIndex = STRIP_COUNT - 1 - stripIndex;

      if (mobile) {
        front.append(makeSpreadContent(frontStory, stripIndex));
        back.append(makeSpreadContent(backStory, mirroredIndex));
      } else {
        front.append(makeLeafContent(frontStory, frontType, stripIndex));
        back.append(makeLeafContent(backStory, backType, mirroredIndex));
      }

      strip.append(front, back);
      stripContainer.append(strip);
    }
  };

  const setUnderlayForTurn = (
    from: number,
    to: number,
    direction: TurnDirection,
    mobile: boolean,
  ) => {
    if (mobile) {
      renderUnderlay(to, to);
    } else if (direction === 1) {
      renderUnderlay(from, to);
    } else {
      renderUnderlay(to, from);
    }
  };

  const updateStrips = (progress: number, direction: TurnDirection) => {
    const mobile = window.matchMedia("(max-width: 650px)").matches;
    const pageWidth = mobile
      ? book.getBoundingClientRect().width
      : book.getBoundingClientRect().width / 2;
    const poses = projectStrips(progress, pageWidth, direction);
    const strips =
      stripContainer.querySelectorAll<HTMLElement>(".last-ferry-strip");
    poses.forEach((pose) => {
      const strip = strips[pose.index];
      if (!strip) return;
      strip.style.transform = `translate3d(${pose.x}px, 0, ${pose.z}px) rotateY(${pose.angle}rad)`;
      strip.style.setProperty("--shade", pose.shade.toFixed(3));
      strip.style.setProperty("--gloss", pose.gloss.toFixed(3));
      strip.style.left = "0";
    });
  };

  const clearTurn = () => {
    turnLayer.hidden = true;
    turnLayer.removeAttribute("data-direction");
    stripContainer.replaceChildren();
    book.removeAttribute("data-turning");
    activeTurn = null;
    updateControls();
  };

  const settle = (commit: boolean) => {
    if (!activeTurn) return;
    const { to, from } = activeTurn;
    window.cancelAnimationFrame(raf);
    raf = 0;
    index = commit ? to : from;
    renderUnderlay(index, index);
    clearTurn();
  };

  const animateTo = (target: number, duration = TURN_DURATION_MS) => {
    if (!activeTurn) return;
    const fromProgress = activeTurn.progress;
    const initialTime = performance.now();
    const direction = activeTurn.direction;

    if (reducedQuery.matches || duration <= 0) {
      settle(target === 1);
      return;
    }

    const frame = (now: number) => {
      if (!activeTurn || destroyed) return;
      const elapsed = Math.min((now - initialTime) / duration, 1);
      const eased = easeInOutCubic(elapsed);
      const progress = fromProgress + (target - fromProgress) * eased;
      activeTurn.progress = progress;
      updateStrips(progress, direction);
      if (elapsed < 1) {
        raf = window.requestAnimationFrame(frame);
      } else {
        settle(target === 1);
      }
    };

    window.cancelAnimationFrame(raf);
    raf = window.requestAnimationFrame(frame);
  };

  const startTurn = (direction: TurnDirection, dragProgress = 0) => {
    if (activeTurn) return false;
    const to = index + direction;
    if (to < 0 || to >= spreads.length) return false;

    const mobile = window.matchMedia("(max-width: 650px)").matches;
    activeTurn = { from: index, to, direction, progress: dragProgress };
    book.dataset.turning = direction === 1 ? "next" : "previous";
    configureTurn(index, to, direction, mobile);
    setUnderlayForTurn(index, to, direction, mobile);
    updateControls();
    updateStrips(dragProgress, direction);
    return true;
  };

  const handleButtonTurn = (direction: TurnDirection) => {
    if (!startTurn(direction)) return;
    animateTo(1);
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (
      activeTurn ||
      !(event.target instanceof Element) ||
      event.target.closest("button")
    ) {
      return;
    }
    drag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      direction: null,
    };
  };

  const handlePointerMove = (event: PointerEvent) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.direction) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) >= Math.abs(dx)) {
        drag = null;
        return;
      }
      const direction: TurnDirection = dx < 0 ? 1 : -1;
      if (!startTurn(direction)) {
        drag = null;
        return;
      }
      drag.direction = direction;
      try {
        book.setPointerCapture(event.pointerId);
      } catch {
        drag = null;
        settle(false);
        return;
      }
    }

    if (!activeTurn || !drag.direction) return;
    const bookWidth = book.getBoundingClientRect().width;
    const pageWidth = Math.max(
      window.matchMedia("(max-width: 650px)").matches
        ? bookWidth
        : bookWidth / 2,
      1,
    );
    const progress = clamp(Math.abs(dx) / pageWidth, 0, 1);
    activeTurn.progress = progress;
    updateStrips(progress, drag.direction);
    event.preventDefault();
  };

  const finishDrag = (event: PointerEvent) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    const direction = drag.direction;
    drag = null;
    if (!direction || !activeTurn) return;
    try {
      book.releasePointerCapture(event.pointerId);
    } catch {
      if (destroyed) return;
    }
    const commit = shouldCommitTurn(activeTurn.progress);
    const target = commit ? 1 : 0;
    const remaining = TURN_DURATION_MS * Math.abs(target - activeTurn.progress);
    animateTo(target, remaining);
  };

  const handleKeyDown = (event: KeyboardEvent) => {
    if (
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.target instanceof HTMLInputElement ||
      event.target instanceof HTMLTextAreaElement ||
      event.target instanceof HTMLSelectElement
    ) {
      return;
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      handleButtonTurn(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      handleButtonTurn(-1);
    }
  };

  const handleReducedMotion = () => {
    if (!reducedQuery.matches || !activeTurn) return;
    settle(true);
  };

  previousButton.addEventListener("click", () => handleButtonTurn(-1), {
    signal,
  });
  nextButton.addEventListener("click", () => handleButtonTurn(1), { signal });
  root.addEventListener("keydown", handleKeyDown, { signal });
  book.addEventListener("pointerdown", handlePointerDown, { signal });
  book.addEventListener("pointermove", handlePointerMove, { signal });
  book.addEventListener("pointerup", finishDrag, { signal });
  book.addEventListener("pointercancel", finishDrag, { signal });
  reducedQuery.addEventListener("change", handleReducedMotion);
  updateControls();

  return {
    destroy: () => {
      destroyed = true;
      window.cancelAnimationFrame(raf);
      abortController.abort();
      reducedQuery.removeEventListener("change", handleReducedMotion);
      drag = null;
    },
  };
};
