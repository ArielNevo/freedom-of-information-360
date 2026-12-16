import { defineConfig } from '@playwright/test';
// uses the Chrome that is already installed; run "npm run build" first
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, workers: 4, reporter: 'list', retries: process.env.CI ? 1 : 0,
  use: { baseURL: 'http://localhost:4173/', channel: 'chrome', locale: 'he-IL', reducedMotion: 'reduce' } as never,
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/', reuseExistingServer: false },
});
