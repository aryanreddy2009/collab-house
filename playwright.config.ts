import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e", timeout: 60_000, workers: 1, reporter: "list",
  // CHROME_PATH lets a machine use a browser that is already installed.
  use: {
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined }, actionTimeout: 8_000, navigationTimeout: 15_000, baseURL: "http://localhost:3100", trace: "retain-on-failure" },
});
