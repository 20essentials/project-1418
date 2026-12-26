import { test, expect } from "@playwright/test";

const SECTION = ".coil";
const CANVAS = ".coil-canvas";
const HEADLINE = ".coil-headline";
const HINT = ".coil-hint";

const labelOf = async (page: import("@playwright/test").Page) =>
  page.getAttribute(CANVAS, "aria-label");

test.describe("portfolio reel section", () => {
  test("renders desktop composition without horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/portfolio-coil");
    const section = page.locator(SECTION);
    await expect(page.locator(CANVAS)).toBeVisible();
    await expect(page.locator(HEADLINE)).toContainText("Good work.");
    await expect(page.locator(HEADLINE)).toContainText(
      "Different perspectives.",
    );
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute("data-coil-state", "running");
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= window.innerWidth &&
        document.body.scrollWidth <= window.innerWidth,
    );
    expect(overflow).toBe(true);
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.screenshot({ path: "screenshots/desktop-reel.png" });
  });

  test("stage stays free of captions, buttons and navigation chrome", async ({
    page,
  }) => {
    await page.goto("/portfolio-coil");
    await expect(page.locator(".coil button")).toHaveCount(0);
    const hint = await page.locator(HINT).textContent();
    expect(hint).toBe("Scroll or drag to explore");
    const canvasLabel = await labelOf(page);
    expect(canvasLabel).toContain("Portfolio reel");
    expect(canvasLabel).toContain("FORME");
  });

  test("arrow keys navigate one project and Home returns to first", async ({
    page,
  }) => {
    await page.goto("/portfolio-coil");
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    await section.focus();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(async () => labelOf(page), { timeout: 5000 })
      .toContain("TIDAL");
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => labelOf(page)).toContain("INDEX");
    await page.keyboard.press("Home");
    await expect.poll(async () => labelOf(page)).toContain("FORME");
  });

  test("wheel input drives the reel", async ({ page }) => {
    await page.goto("/portfolio-coil");
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    await section.focus();
    const before = await page.screenshot();
    await page.mouse.move(720, 620);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 140);
      await page.waitForTimeout(60);
    }
    await page.waitForTimeout(250);
    const mid = await page.screenshot();
    expect(Buffer.from(mid)).not.toEqual(Buffer.from(before));
    await page.waitForTimeout(2500);
    const label = await labelOf(page);
    expect(label).toContain("TIDAL");
    await page.screenshot({ path: "screenshots/after-wheel.png" });
  });

  test("drag left advances and settles to nearest project", async ({
    page,
  }) => {
    await page.goto("/portfolio-coil");
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    await page.mouse.move(920, 450);
    await page.mouse.down();
    await page.mouse.move(640, 450, { steps: 12 });
    await page.mouse.up();
    await expect
      .poll(async () => labelOf(page), { timeout: 5000 })
      .toContain("TIDAL");
  });

  test("stops the loop when the section is offscreen", async ({ page }) => {
    await page.goto("/portfolio-coil");
    await page.evaluate(() => {
      const spacer = document.createElement("div");
      spacer.style.height = "100vh";
      document.body.appendChild(spacer);
    });
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute("data-coil-state", "running", {
      timeout: 3000,
    });
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(section).toHaveAttribute("data-coil-state", "paused", {
      timeout: 3000,
    });
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute("data-coil-state", "running", {
      timeout: 3000,
    });
  });
});

test.describe("portfolio reel responsive", () => {
  test("phone keeps horizontal reel and full-viewport stage", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/portfolio-coil");
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute("data-coil-state", "running");
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    );
    expect(overflow).toBe(true);
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(600);
    await page.screenshot({ path: "screenshots/phone-reel.png" });
    await page.mouse.move(195, 500);
    await page.mouse.down();
    await page.mouse.move(40, 500, { steps: 10 });
    await page.mouse.up();
    await expect
      .poll(async () => labelOf(page), { timeout: 5000 })
      .toContain("TIDAL");
  });
});

test.describe("portfolio reel gallery preview", () => {
  test("?gallery hides the exploration hint and auto-advances", async ({
    page,
  }) => {
    await page.goto("/portfolio-coil?gallery");
    const section = page.locator(SECTION);
    await expect(section).toBeVisible();
    await expect(page.locator(HINT)).toBeHidden();
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute("data-coil-state", "running");
    await page.waitForTimeout(7500);
    const label = await labelOf(page);
    expect(label).toContain("TIDAL");
  });
});

test.describe("portfolio reel missing WebGL fallback", () => {
  test("renders the accessible static grid when WebGL is unavailable", async ({
    page,
  }) => {
    const context = page.context();
    await context.close();
    const { chromium } = await import("@playwright/test");
    const noGl = await chromium.launch({
      args: [
        "--disable-webgl",
        "--disable-webgl2",
        "--enable-unsafe-swiftshader",
      ],
    });
    const glPage = await noGl.newPage({
      viewport: { width: 1440, height: 900 },
    });
    await glPage.goto("/portfolio-coil");
    const section = glPage.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    await expect(glPage.locator(CANVAS)).toBeHidden();
    const imgs = glPage.locator(".coil-fallback-grid img");
    await expect(imgs).toHaveCount(6);
    await expect(imgs.first()).toHaveAttribute("alt", /FORME — Architecture/);
    const names = await glPage
      .locator(".coil-fallback-grid figcaption")
      .allTextContents();
    expect(names).toEqual([
      "FORME",
      "TIDAL",
      "INDEX",
      "MORPH",
      "MAISON",
      "VERDANT",
    ]);
    expect(await glPage.locator(".coil button").count()).toBe(0);
    await expect(
      glPage.locator(".coil-fallback-grid a").first(),
    ).toHaveAttribute("href", "#");
    await glPage.screenshot({ path: "screenshots/fallback-grid.png" });
    await noGl.close();
  });
});

test.describe("portfolio reel reduced motion", () => {
  test("explicit navigation still updates instantly", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/portfolio-coil");
    const section = page.locator(SECTION);
    await section.scrollIntoViewIfNeeded();
    await section.focus();
    await page.keyboard.press("ArrowRight");
    await expect
      .poll(async () => labelOf(page), { timeout: 1500 })
      .toContain("TIDAL");
    await page.keyboard.press("Home");
    await expect
      .poll(async () => labelOf(page), { timeout: 1500 })
      .toContain("FORME");
  });
});
