import { defineConfig } from '@playwright/test';

const url = process.env.QA_BASE_URL ?? 'http://127.0.0.1:3055';
const chromium = process.env.QA_CHROMIUM_PATH;

export default defineConfig({
  testDir: './tests/e2e',
  retries: 0,
  timeout: 60_000,
  workers: 3,
  use: { baseURL: url, viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium', launchOptions: chromium ? { executablePath: chromium } : {} } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: process.env.QA_BASE_URL ? undefined : {
    command: 'node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port 3055',
    url,
    env: { SITE_CONTENT_MODE: 'demo' },
    reuseExistingServer: true,
  },
});
