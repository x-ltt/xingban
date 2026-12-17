import { defineConfig, devices } from '@playwright/test';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const address = 'http://127.0.0.1:5191';
export default defineConfig({
  testDir: './e2e',
  timeout: 75_000,
  expect: { timeout: 8000 },
  fullyParallel: true,
  workers: 2,
  retries: 0,
  reporter: [['list'], ['json', { outputFile: 'docs/acceptance/evidence/e2e/results.json' }]],
  outputDir: 'docs/acceptance/evidence/e2e/diagnostics',
  use: {
    baseURL: address,
    locale: 'zh-CN',
    timezoneId: 'Asia/Shanghai',
    trace: { mode: 'retain-on-failure', sources: true, screenshots: false, snapshots: false },
    screenshot: 'only-on-failure',
    acceptDownloads: true,
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    // Keep action traces and the explicit evidence screenshots. Continuous
    // frame capture on Windows can prevent WebKit from closing the restore profile.
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: 'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5191 --strictPort',
    url: address + '/version.json',
    reuseExistingServer: false,
    env: { XINGBAN_FORUM_DATA_DIR: mkdtempSync(join(tmpdir(), 'tongyu-test-forum-')) },
    timeout: 25_000,
  },
});
