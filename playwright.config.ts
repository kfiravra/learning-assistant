import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/e2e',
  use: { baseURL: 'http://localhost:3000' },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // Test code that passes the fake LLM into the application; task 4 writes it.
    command: 'tsx tests/e2e/server.ts',
    url: 'http://localhost:3000/api/health',
    // Never an already running server: it may hold a real key.
    reuseExistingServer: false,
  },
});
