import { defineConfig } from '@playwright/test';
// BASE_URL=http://localhost:8360/ checks a site that already runs, such as the office folder
const at = process.env.BASE_URL;
// uses the Chrome that is already installed; run "npm run build" first
export default defineConfig({
  testDir: 'tests/e2e', timeout: 60_000, workers: 4, reporter: 'list', retries: process.env.CI ? 1 : 0,
  use: { baseURL: at ?? 'http://localhost:4173/', channel: 'chrome', locale: 'he-IL', reducedMotion: 'reduce' } as never,
  webServer: at ? undefined : { command: 'npm run preview', url: 'http://localhost:4173/', reuseExistingServer: false },
});
