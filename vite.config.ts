import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

import { cloudflare } from "@cloudflare/vite-plugin";

/**
 * Dev-only SPA history fallback.
 *
 * Direct navigation / refresh on client routes (e.g. /katalog, /admin/login)
 * returned 404 because the Cloudflare Vite plugin serves the worker/assets
 * without a history fallback in dev. Rewrite HTML page requests to
 * /index.html so React Router can handle them. Production is covered by
 * wrangler.jsonc assets.not_found_handling = "single-page-application".
 */
function spaHistoryFallback(): Plugin {
  return {
    name: 'spa-history-fallback-dev',
    enforce: 'pre',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.method === 'GET' && req.headers.accept?.includes('text/html') && req.url) {
          const { pathname } = new URL(req.url, 'http://localhost')
          const hasFileExtension = /\.[^/]+$/.test(pathname)
          const isApiOrDevAsset =
            pathname.startsWith('/api/') ||
            pathname.startsWith('/@') ||
            pathname === '/mockServiceWorker.js'
          if (!hasFileExtension && !isApiOrDevAsset) {
            req.url = '/index.html'
          }
        }
        next()
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [spaHistoryFallback(), react(), cloudflare()],
  server: {
    port: 5174,
    strictPort: true,
    host: true,
    fs: {
      strict: false,
    },
  },
  appType: 'spa',
})
