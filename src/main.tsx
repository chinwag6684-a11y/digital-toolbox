import { StrictMode, useState, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryProvider } from './lib/api/provider'
import { env } from './lib/env'
import { ErrorBoundary } from './components/ErrorBoundary'
import './index.css'
import App from './App.tsx'

env.log()

// Production: validasi VITE_API_BASE_URL sebelum render. Jika tidak valid,
// tampilkan pesan konfigurasi alih-alih menjalankan aplikasi tanpa API yang dapat dijangkau.
const { isValid, errors } = env.validate()

if (import.meta.env.PROD && !isValid) {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <div style={{ padding: '2rem', textAlign: 'center', color: '#b3261e' }}>
          <h2>⚠️ Konfigurasi Produksi Belum Lengkap</h2>
          <p>Frontend tidak dapat dijalankan karena konfigurasi API belum benar:</p>
          <ul style={{ textAlign: 'left', display: 'inline-block' }}>
            {errors.map((e) => (
              <li key={e}>{e}</li>
            ))}
          </ul>
          <p>
            Isi <code>VITE_API_BASE_URL</code> di variabel lingkungan Cloudflare (mis.
            <code>https://api.digitalbox.example</code>) lalu redeploy.
          </p>
        </div>
      </ErrorBoundary>
    </StrictMode>,
  )
} else {
  let mswError: Error | null = null

  const mswPromise = (async () => {
    if (!import.meta.env.DEV) {
      return
    }
    try {
      const { worker } = await import('./mocks/browser')
      await worker.start({ quiet: false })
      console.log('[MSW] Mock worker active — API requests diintersep ke handler demo.')
    } catch (error) {
      mswError = error as Error
      console.error('[MSW] Gagal memulai mock worker:', error)
    }
  })()

  function AppWithMswGuard() {
    const [ready, setReady] = useState(import.meta.env.DEV)

    useEffect(() => {
      if (!import.meta.env.DEV) {
        setReady(true)
        return
      }
      mswPromise.then(() => setReady(true))
    }, [])

    if (!ready) {
      return (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#b3261e' }}>
          <p>🔧 Memulai MSW mock worker… silakan tunggu sebentar.</p>
        </div>
      )
    }

    if (import.meta.env.DEV && mswError) {
      return (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#b3261e' }}>
          <h2>MSW Gagal Dimulai</h2>
          <p>{mswError.message}</p>
          <p>Pastikan menjalankan <code>npm run dev</code> (bukan production build).</p>
        </div>
      )
    }

    return <App />
  }

  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <QueryProvider>
          <AppWithMswGuard />
        </QueryProvider>
      </ErrorBoundary>
    </StrictMode>,
  )
}
