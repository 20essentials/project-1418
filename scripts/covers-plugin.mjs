import { existsSync, mkdirSync, readdirSync, unlinkSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { convertToAvif } from "./optimize-assets.mjs";

const require = createRequire(import.meta.url);

const coverPathFor = (root, slug) =>
  join(root, "public", "assets", slug, "cover-desktop.avif");

const getSlugs = (root) =>
  readdirSync(join(root, "src", "pages"))
    .filter((file) => file.endsWith(".astro") && file !== "index.astro")
    .map((file) => file.replace(/\.astro$/, ""));

const waitForServer = async (url, attempts = 60) => {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return false;
};

const syncCovers = async ({ root, port }) => {
  const slugs = getSlugs(root);
  const missing = slugs.filter((slug) => !existsSync(coverPathFor(root, slug)));
  const present = slugs.length - missing.length;

  if (missing.length === 0) {
    console.log(
      `[covers] state: ${present}/${slugs.length} covers ready, nothing to create`,
    );
    return;
  }

  console.log(
    `[covers] state: ${present}/${slugs.length} covers ready, creating: ${missing.join(", ")}`,
  );

  const base = `http://localhost:${port}`;
  const ready = await waitForServer(`${base}/`);
  if (!ready) {
    console.log("[covers] dev server not reachable, skipping cover generation");
    return;
  }

  const { chromium } = require("@playwright/test");
  const browser = await chromium.launch({
    args: ["--enable-unsafe-swiftshader"],
  });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();

  try {
    for (const slug of missing) {
      const target = coverPathFor(root, slug);
      const rawTarget = target.replace(/\.avif$/, ".png");
      mkdirSync(join(root, "public", "assets", slug), { recursive: true });
      console.log(`[covers] capturing: ${slug}`);
      await page.goto(`${base}/${slug}`, { waitUntil: "load", timeout: 30000 });
      await page.waitForTimeout(3500);
      await page.screenshot({ path: rawTarget, type: "png" });
      convertToAvif(rawTarget, target);
      unlinkSync(rawTarget);
      console.log(`[covers] created: ${slug}`);
    }
  } finally {
    await browser.close();
  }

  console.log(`[covers] state: ${slugs.length}/${slugs.length} covers ready`);
};

export const coversPlugin = () => ({
  name: "dev-covers",
  apply: "serve",
  configureServer(server) {
    const run = () => {
      const address = server.httpServer?.address();
      const port = typeof address === "object" && address ? address.port : 4321;
      syncCovers({ root: server.config.root, port }).catch((error) => {
        console.log(`[covers] error: ${error.message}`);
      });
    };

    if (server.httpServer?.listening) run();
    else server.httpServer?.once("listening", run);
  },
});
