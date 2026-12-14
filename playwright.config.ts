import { defineConfig, devices } from '@playwright/test'

// Cloud sessions: CHROMIUM=/opt/pw-browsers/chromium npm run test:e2e
const executablePath = process.env.CHROMIUM

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: 'http://localhost:4322', trace: 'off' },
  webServer: { command: 'npx vite preview --port 4322 --strictPort', url: 'http://localhost:4322', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'asztal', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions: { executablePath } } },
    { name: 'telefon', use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, launchOptions: { executablePath } } },
  ],
})
