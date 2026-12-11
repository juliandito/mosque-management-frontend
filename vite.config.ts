import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const port = Number(env.VITE_PORT ?? 5791)
  const safePort = Number.isFinite(port) && port > 0 ? port : 5791

  return {
    plugins: [react()],
    resolve: {
      alias: { '@': path.resolve(import.meta.dirname, './src') },
    },
    server: { host: '0.0.0.0', port: safePort, strictPort: true },
    preview: { host: '0.0.0.0', port: safePort, strictPort: true },
  }
})
