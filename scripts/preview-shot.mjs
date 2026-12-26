import { spawnSync } from "node:child_process";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const projectRoot = join(dirname(fileURLToPath(import.meta.url)), "..");

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

const startStaticServer = (distDir, base) =>
  new Promise((resolve) => {
    const server = createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      let pathname = decodeURIComponent(url.pathname);

      if (base !== "/" && pathname.startsWith(base)) {
        pathname = pathname.slice(base.length - 1);
      }

      if (pathname.endsWith("/")) pathname = `${pathname}index.html`;

      const file = join(distDir, pathname);
      if (!existsSync(file) || !statSync(file).isFile()) {
        res.statusCode = 404;
        res.end("Not found");
        return;
      }

      res.setHeader(
        "Content-Type",
        contentTypes[extname(file)] || "application/octet-stream",
      );
      createReadStream(file).pipe(res);
    });

    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      resolve({ server, port: address.port });
    });
  });

export const previewShot = () => {
  let base = "/";

  return {
    name: "preview-shot",
    hooks: {
      "astro:config:done": ({ config }) => {
        base = config.base || "/";
      },
      "astro:build:done": async ({ dir }) => {
        const distDir = fileURLToPath(dir);
        const { server, port } = await startStaticServer(distDir, base);
        const pngPath = join(
          tmpdir(),
          `project-1418-preview-${Date.now()}.png`,
        );
        const previewDir = join(projectRoot, "preview");
        const targetPath = join(previewDir, "project-1418.avif");
        const tempTarget = join(previewDir, "project-1418.tmp.avif");

        mkdirSync(previewDir, { recursive: true });

        try {
          const { chromium } = require("@playwright/test");
          const browser = await chromium.launch({
            args: ["--enable-unsafe-swiftshader"],
          });
          const context = await browser.newContext({
            viewport: { width: 1600, height: 900 },
            deviceScaleFactor: 1,
          });
          const page = await context.newPage();
          const pageUrl = `http://127.0.0.1:${port}${base}`;

          await page.goto(pageUrl, { waitUntil: "load", timeout: 30000 });
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(1400);
          await page.screenshot({
            path: pngPath,
            fullPage: false,
            type: "png",
          });
          await browser.close();

          const result = spawnSync(
            "ffmpeg",
            [
              "-y",
              "-i",
              pngPath,
              "-frames:v",
              "1",
              "-c:v",
              "libsvtav1",
              "-preset",
              "6",
              "-crf",
              "30",
              "-still-picture",
              "1",
              "-pix_fmt",
              "yuv420p",
              tempTarget,
            ],
            { stdio: "pipe" },
          );

          if (result.status !== 0) {
            throw new Error(result.stderr?.toString() || "ffmpeg failed");
          }

          renameSync(tempTarget, targetPath);
          console.log("[preview] updated preview/project-1418.avif");
        } finally {
          server.close();
          rmSync(pngPath, { force: true });
          rmSync(tempTarget, { force: true });
        }
      },
    },
  };
};
