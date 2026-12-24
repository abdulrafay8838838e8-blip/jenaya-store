import { defineConfig } from "@playwright/test";

/** Runs against a site that is already up and a throwaway database. Never point this at the live shop. */
export default defineConfig({
  testDir: "tests",
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: process.env.TEST_URL ?? "http://localhost:3000",
    screenshot: "only-on-failure",
    launchOptions: process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {},
  },
});
