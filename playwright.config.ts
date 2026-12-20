import { defineConfig } from "@playwright/test";
const baseURL = process.env.TEST_URL || "http://127.0.0.1:3287";
export default defineConfig({
  testDir: "tests",
  timeout: 25000,
  workers: 2,
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL,
    channel: process.env.PW_BROWSER || "chrome",
    viewport: { width: 1366, height: 860 },
  },
  webServer: process.env.TEST_URL
    ? undefined
    : {
        command: "npm start",
        env: {
          PORT: "3287",
          GOOGLE_CLIENT_ID: "mock.apps.googleusercontent.com",
          GOOGLE_CLIENT_SECRET: "mock-google-secret",
          CLOUDFLARE_API_TOKEN: "mock-only",
          CLOUDFLARE_ACCOUNT_ID: "0".repeat(32),
        },
        url: baseURL,
      },
});
