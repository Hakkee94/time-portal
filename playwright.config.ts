import { defineConfig } from '@playwright/test'

// The default runner uses an isolated browser and compiled dist/ files. No web server or credentials.
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  reporter: 'line',
  workers: 2,
  timeout: 45_000,
  use: {
    actionTimeout: 7000,
    baseURL: 'https://museum.test',
    browserName: 'chromium',
    viewport: { width: 1440, height: 900 },
    launchOptions: process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : undefined,
    screenshot: 'only-on-failure',
    reducedMotion: 'reduce',
    serviceWorkers: 'block',
  },
})
