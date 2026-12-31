import { afterEach, describe, expect, it, vi } from "vitest";
import { mountLastFerry } from "../../animations/the-last-ferry/mount";

const spreads = [
  {
    images: [
      { src: "/first-a.avif", alt: "First photo." },
      { src: "/first-b.avif", alt: "Second photo." },
    ],
    chapter: "01 / First",
    heading: "First passage",
    passage: "The first story.",
  },
  {
    images: [
      { src: "/next-a.avif", alt: "Third photo." },
      { src: "/next-b.avif", alt: "Fourth photo." },
    ],
    chapter: "02 / Next",
    heading: "Next passage",
    passage: "The next story.",
  },
];

const mediaDescriptor = Object.getOwnPropertyDescriptor(window, "matchMedia");

const mountFixture = (reducedMotion: boolean) => {
  document.body.innerHTML = `
    <section data-last-ferry>
      <div data-ferry-book tabindex="0">
        <figure data-page-left></figure>
        <article data-page-right></article>
        <div data-ferry-turn hidden><div data-ferry-strips></div></div>
      </div>
      <span data-ferry-current>1</span>
      <button data-ferry-previous></button>
      <button data-ferry-next></button>
      <script type="application/json" data-ferry-spreads>${JSON.stringify(spreads)}</script>
    </section>`;
  const root = document.querySelector<HTMLElement>("[data-last-ferry]");
  const book = root?.querySelector<HTMLElement>("[data-ferry-book]");
  if (!root || !book) throw new Error("Fixture markup was not created");
  Object.defineProperty(book, "getBoundingClientRect", {
    value: () =>
      ({
        width: 800,
        height: 600,
        left: 0,
        top: 0,
        right: 800,
        bottom: 600,
        x: 0,
        y: 0,
        toJSON: () => ({}),
      }) as DOMRect,
  });
  Object.defineProperty(book, "setPointerCapture", { value: vi.fn() });
  Object.defineProperty(book, "releasePointerCapture", { value: vi.fn() });
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: (media: string) =>
      Object.assign(new EventTarget(), {
        matches: media.includes("prefers-reduced-motion")
          ? reducedMotion
          : false,
        media,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
      }) as MediaQueryList,
  });
  const cleanup = mountLastFerry(root)?.destroy;
  if (!cleanup) throw new Error("Animation did not mount");
  return { root, book, cleanup };
};

const dispatchPointer = (
  book: HTMLElement,
  type: string,
  clientX: number,
  clientY = 100,
) => {
  const event = new Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(event, {
    pointerId: { value: 1 },
    clientX: { value: clientX },
    clientY: { value: clientY },
  });
  book.dispatchEvent(event);
};

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  if (mediaDescriptor) {
    Object.defineProperty(window, "matchMedia", mediaDescriptor);
  } else {
    Reflect.deleteProperty(window, "matchMedia");
  }
});

describe("The Last Ferry page controls", () => {
  it("navigates with buttons and arrow keys and disables the ends", () => {
    const { root, book, cleanup } = mountFixture(true);
    const previous = root.querySelector<HTMLButtonElement>(
      "[data-ferry-previous]",
    );
    const next = root.querySelector<HTMLButtonElement>("[data-ferry-next]");
    const count = root.querySelector<HTMLElement>("[data-ferry-current]");
    const passage = root.querySelector<HTMLElement>("[data-page-right]");

    expect(previous?.disabled).toBe(true);
    next?.click();
    expect(count?.textContent).toBe("2");
    expect(passage?.textContent).toContain("Next passage");
    expect(next?.disabled).toBe(true);

    book.dispatchEvent(
      new KeyboardEvent("keydown", { bubbles: true, key: "ArrowLeft" }),
    );
    expect(count?.textContent).toBe("1");
    expect(previous?.disabled).toBe(true);
    cleanup();
  });

  it("updates instantly and does not schedule frames when reduced motion is on", () => {
    const { root, cleanup } = mountFixture(true);
    const next = root.querySelector<HTMLButtonElement>("[data-ferry-next]");
    const count = root.querySelector<HTMLElement>("[data-ferry-current]");
    const requestFrame = vi.spyOn(window, "requestAnimationFrame");

    next?.click();

    expect(count?.textContent).toBe("2");
    expect(requestFrame).not.toHaveBeenCalled();
    cleanup();
  });

  it("builds aligned front and reversed back slices across the moving leaf", () => {
    const { root, cleanup } = mountFixture(false);
    root.querySelector<HTMLButtonElement>("[data-ferry-next]")?.click();

    const strips = root.querySelectorAll<HTMLElement>(".last-ferry-strip");
    expect(strips).toHaveLength(24);
    expect(
      strips[0]
        .querySelector(".last-ferry-face-front")
        ?.firstElementChild?.getAttribute("data-slice-index"),
    ).toBe("0");
    expect(
      strips[0]
        .querySelector(".last-ferry-face-back")
        ?.firstElementChild?.getAttribute("data-slice-index"),
    ).toBe("23");
    expect(
      strips[23]
        .querySelector(".last-ferry-face-front")
        ?.firstElementChild?.getAttribute("data-slice-index"),
    ).toBe("23");
    expect(
      strips[23]
        .querySelector(".last-ferry-face-back")
        ?.firstElementChild?.getAttribute("data-slice-index"),
    ).toBe("0");

    cleanup();
  });

  it("commits a horizontal drag past the threshold and settles a short drag back", () => {
    const { root, book, cleanup } = mountFixture(false);
    const callbacks: FrameRequestCallback[] = [];
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((callback) => {
      callbacks.push(callback);
      return callbacks.length;
    });
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {});
    const count = root.querySelector<HTMLElement>("[data-ferry-current]");
    const previous = root.querySelector<HTMLButtonElement>(
      "[data-ferry-previous]",
    );

    dispatchPointer(book, "pointerdown", 600);
    dispatchPointer(book, "pointermove", 400);
    dispatchPointer(book, "pointerup", 400);
    callbacks.shift()?.(performance.now() + 1000);
    expect(count?.textContent).toBe("2");

    previous?.click();
    callbacks.shift()?.(performance.now() + 1000);
    expect(count?.textContent).toBe("1");

    dispatchPointer(book, "pointerdown", 600);
    dispatchPointer(book, "pointermove", 560);
    dispatchPointer(book, "pointerup", 560);
    callbacks.shift()?.(performance.now() + 1000);
    expect(count?.textContent).toBe("1");
    cleanup();
  });
});
