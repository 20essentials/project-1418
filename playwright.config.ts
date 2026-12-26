import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 30000,
  retries: 0,
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:4321",
    headless: true,
    screenshot: "off",
    launchOptions: {
      args: ["--enable-unsafe-swiftshader"],
    },
  },
  webServer: {
    command: "pnpm astro dev --port 4321 --host 127.0.0.1",
    url: "http://127.0.0.1:4321",
    reuseExistingServer: true,
    timeout: 120000,
  },
});
