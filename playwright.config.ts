import { defineConfig } from '@playwright/test'

// Both builds talk to the mocked Go API at 127.0.0.1:8080 (tests/support/mock-api.ts).
const API = 'http://127.0.0.1:8080'
const parity = process.env.PARITY === '1'

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4330', trace: 'retain-on-failure' },
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide' } },
  snapshotPathTemplate: '.test-dist/parity-baselines/{testFilePath}/{arg}{ext}',
  projects: [
    { name: 'browser', testDir: './tests/browser' },
    // Each case snapshots two full DOMs with computed styles; 30 s is too tight at 8 workers.
    {
      name: 'parity',
      testDir: './tests/parity',
      timeout: 120_000,
      expect: { timeout: 15_000 },
      // Under 8 workers Chromium occasionally rasterizes text next to an overlay with
      // grayscale instead of subpixel anti-aliasing in one build (DOM/styles/rects match).
      // One retry; a case that only passes on retry is reported as "flaky".
      retries: 1,
    },
  ],
  webServer: [
    {
      command: `VITE_API_URL=${API} npx vite build --outDir .test-dist/react && npx vite preview --outDir .test-dist/react --host 127.0.0.1 --port 4330 --strictPort --bypass-lock`,
      url: 'http://127.0.0.1:4330',
      reuseExistingServer: false,
      timeout: 120_000,
    },
    ...(parity
      ? [
          {
            // Reference build: the Astro app, built from the sibling repo into this repo's .test-dist-astro.
            command: `cd ../mosque-management-client && PUBLIC_API_URL=${API} npx astro build --outDir ../mosque-management-frontend/.test-dist-astro && cd ../mosque-management-frontend && npx vite preview --outDir .test-dist-astro --host 127.0.0.1 --port 4329 --strictPort --bypass-lock`,
            url: 'http://127.0.0.1:4329',
            reuseExistingServer: false,
            timeout: 180_000,
          },
        ]
      : []),
  ],
})
