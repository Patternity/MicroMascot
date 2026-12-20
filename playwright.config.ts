import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.browser.mjs',
  use: { browserName: 'chromium', baseURL: 'http://127.0.0.1:4281', viewport: { width: 1000, height: 900 } },
  webServer: {
    command: 'python3 -m http.server 4281 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4281/demo/',
    reuseExistingServer: true,
  },
});
