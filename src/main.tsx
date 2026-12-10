import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryProvider } from './lib/api/provider'
import { env } from './lib/env'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'
import App from './App.tsx'

env.log()

async function startMockWorkerIfNeeded() {
  // MSW hanya untuk development lokal tanpa backend real.
  // Jangan biarkan kegagalan service worker memblokir aplikasi.
  // import.meta.env.DEV=false di production build membuat Rollup
  // mengeliminasi chunk MSW dari bundle produksi.
  if (!import.meta.env.DEV || !env.isUsingMockApi()) return
  try {
    const { worker } = await import('./mocks/browser')
    await worker.start({ quiet: true })
  } catch (error) {
    console.warn('[MSW] Gagal memulai mock worker, aplikasi tetap berjalan:', error)
  }
}

void startMockWorkerIfNeeded()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryProvider>
        <App />
      </QueryProvider>
    </ErrorBoundary>
  </StrictMode>,
)
