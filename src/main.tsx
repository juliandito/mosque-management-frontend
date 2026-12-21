import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@/styles/global.css'
import '@/styles/sections/site-header.css'
import '@/styles/sections/dashboard.css'
import '@/styles/sections/mosque-scene.css'
import '@/styles/sections/keuangan.css'
import '@/styles/sections/khotib.css'
import '@/styles/sections/management.css'
import '@/styles/sections/pengguna.css'
import { App } from '@/App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
