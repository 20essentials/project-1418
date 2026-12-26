// @ts-check
import { defineConfig, fontProviders } from "astro/config";
import react from "@astrojs/react";
import { coversPlugin } from "./scripts/covers-plugin.mjs";
import { previewShot } from "./scripts/preview-shot.mjs";

// https://astro.build/config
export default defineConfig({
  build: {
    assets: "static",
  },

  fonts: [
    {
      name: "Fraunces",
      cssVariable: "--font-fraunces",
      provider: fontProviders.fontsource(),
      weights: ["100 900"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["serif"],
    },
    {
      name: "Inter",
      cssVariable: "--font-inter",
      provider: fontProviders.fontsource(),
      weights: ["100 900"],
      styles: ["normal"],
      subsets: ["latin"],
      fallbacks: ["sans-serif"],
    },
  ],
  base: import.meta.env.DEV ? undefined : "/project-1418/",
  site: import.meta.env.DEV
    ? "http://localhost:4321/"
    : "https://20essentials.github.io/project-1418/",

  integrations: [react(), previewShot()],
  vite: {
    plugins: [coversPlugin()],
  },
});
