import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  expect: { timeout: 15000 },
  use: { baseURL: "http://127.0.0.1:3000", trace: "off" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    { name: "firefox", use: { ...devices["Desktop Firefox"] } },
    { name: "webkit", use: { ...devices["Desktop Safari"] } },
  ],
  webServer: {
    command: "npm run start -- --hostname 127.0.0.1",
    env: {
      MOVSEG_LOCAL_HTTP: "true",
      MOVSEG_API_URL: process.env.MOVSEG_API_URL ?? "http://127.0.0.1:8080",
      MOVSEG_WEB_ORIGIN: "http://127.0.0.1:3000",
    },
    url: "http://127.0.0.1:3000/login",
    reuseExistingServer: !process.env.CI,
  },
});
