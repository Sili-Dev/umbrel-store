import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

const local = '/opt/pw-browsers/chromium';
// One console is one room: to run spec files side by side, give each its own port.
const PORT = process.env.E2E_PORT ?? '3123';
export default defineConfig({
  testDir: 'e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 }, // without a graphics card a phone waits seconds for the next picture
  outputDir: `test-results/${PORT}`,
  workers: 1, // one console, one room
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'], ...(existsSync(local) && { executablePath: local }) },
  },
  webServer: { command: 'node server/main.ts', env: { PORT }, url: `http://localhost:${PORT}/health`, reuseExistingServer: false },
});
