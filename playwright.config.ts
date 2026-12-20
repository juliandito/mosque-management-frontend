import { defineConfig } from '@playwright/test'

// The build talks to a mocked Go API at 127.0.0.1:8080 (tests/support/mock-api.ts).
const API = 'http://127.0.0.1:8080'

export default defineConfig({
  testDir: './tests/browser',
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://127.0.0.1:4330', trace: 'retain-on-failure' },
  webServer: {
    command: `VITE_API_URL=${API} npx vite build --outDir .test-dist/react && npx vite preview --outDir .test-dist/react --host 127.0.0.1 --port 4330 --strictPort --bypass-lock`,
    url: 'http://127.0.0.1:4330',
    reuseExistingServer: false,
    timeout: 120_000,
  },
})
