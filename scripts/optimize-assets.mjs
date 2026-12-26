import { existsSync, readdirSync, statSync, unlinkSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SOURCE_EXTENSIONS = new Set([
  ".jpg",
  ".jpeg",
  ".png",
  ".webp",
  ".bmp",
  ".tif",
  ".tiff",
]);
const MAX_WIDTH = 1920;
const CRF = 32;

export const convertToAvif = (source, target) => {
  const result = spawnSync(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-i",
      source,
      "-vf",
      `scale='min(${MAX_WIDTH},iw)':-2`,
      "-c:v",
      "libsvtav1",
      "-still-picture",
      "1",
      "-crf",
      String(CRF),
      "-cpu-used",
      "6",
      target,
    ],
    { stdio: "pipe" },
  );

  if (result.status !== 0) {
    const detail = result.stderr?.toString().trim() || "ffmpeg failed";
    throw new Error(`convertToAvif ${source}: ${detail}`);
  }
};

const collectSources = (dir) => {
  const files = [];
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      files.push(...collectSources(fullPath));
      continue;
    }
    if (SOURCE_EXTENSIONS.has(extname(entry).toLowerCase()))
      files.push(fullPath);
  }
  return files;
};

export const optimizeAssets = ({ root, log = () => {} }) => {
  const targetDirs = [
    join(root, "public", "assets"),
    join(root, "screenshots"),
  ];
  const converted = [];
  for (const dir of targetDirs) {
    if (!existsSync(dir)) continue;
    for (const source of collectSources(dir)) {
      const target = `${source.slice(0, -extname(source).length)}.avif`;
      const before = statSync(source).size;
      convertToAvif(source, target);
      unlinkSync(source);
      const after = statSync(target).size;
      converted.push({ source, target, before, after });
      log(
        `[assets] ${source.replace(root, "")} ${Math.round(before / 1024)}kb -> ${target.replace(root, "")} ${Math.round(after / 1024)}kb`,
      );
    }
  }
  return converted;
};

const isDirectRun =
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const root = resolve(process.cwd());
  const converted = optimizeAssets({
    root,
    log: (message) => console.log(message),
  });
  console.log(`[assets] optimized ${converted.length} file(s)`);
}
