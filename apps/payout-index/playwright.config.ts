import { defineConfig, devices } from "@playwright/test";

/** End-to-end tests over the committed snapshot: the site is static, so no upstream is called. */
export default defineConfig({
  testDir: "e2e",
  timeout: 30_000,
  retries: 0,
  workers: 1,
  reporter: [["list"]],
  use: { baseURL: "http://localhost:3403", trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "mobile", use: { ...devices["Pixel 7"] } },
  ],
  webServer: {
    command: "pnpm exec next start -p 3403",
    url: "http://localhost:3403",
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
