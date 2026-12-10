import { QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense, type ReactNode } from 'react'
import { queryClient } from './queryClient'

/**
 * ReactQueryDevtools hanya untuk development dan di-lazy-load.
 * Import statis pernah membuat seluruh aplikasi blank ketika chunk
 * devtools gagal dimuat (mis. race dep-optimizer Vite): module yang
 * gagal dimuat bukan lagi masalah kritis berkat .catch ke komponen null.
 * Di production build (import.meta.env.DEV=false) kode ini tereliminasi.
 */
const ReactQueryDevtools = import.meta.env.DEV
  ? lazy(() =>
      import('@tanstack/react-query-devtools')
        .then((m) => ({ default: m.ReactQueryDevtools }))
        .catch(() => ({ default: () => null })),
    )
  : null

export function QueryProvider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      {ReactQueryDevtools && (
        <Suspense fallback={null}>
          <ReactQueryDevtools initialIsOpen={false} />
        </Suspense>
      )}
    </QueryClientProvider>
  )
}
