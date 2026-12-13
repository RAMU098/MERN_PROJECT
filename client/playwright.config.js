import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:5197",
    viewport: { width: 1440, height: 900 },
  },
  globalSetup: "./tests/start.js",
});
