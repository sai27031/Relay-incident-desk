import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4321';
export default defineConfig({
  testDir: './e2e',
  use: {
    baseURL,
    viewport: { width: 1440, height: 1000 },
    timezoneId: 'UTC',
    trace: 'retain-on-failure',
  },
  workers: 1,
  webServer: {
    command: 'npm start',
    env: {
      PORT: '4321',
      HOST: '127.0.0.1',
      SECURE_COOKIE: 'false',
      MONGODB_URI: process.env.E2E_MONGODB_URI || 'mongodb://127.0.0.1:27017/relay_browser_test',
    },
    url: baseURL + '/api/health',
  },
});
