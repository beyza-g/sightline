// Visual regression and the dev pages. --bypass-lock lets it run next to your own `npm run dev`.
// It needs the dev server: the harness and /dev/view exist only there.
import process from 'node:process'
import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './e2e/visual',
  snapshotPathTemplate: '{testDir}/baselines/{arg}{ext}',
  // Only baselines.yml writes baselines; it passes --update-snapshots=all.
  updateSnapshots: 'none',
  forbidOnly: !!process.env.CI,
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://localhost:5199',
  },
  webServer: {
    command: 'npm run dev -- --port 5199 --strictPort --bypass-lock',
    port: 5199,
    reuseExistingServer: !process.env.CI,
  },
})
