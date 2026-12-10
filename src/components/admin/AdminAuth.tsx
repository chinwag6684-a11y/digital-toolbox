import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useMe, useLogin, useLogout } from '../../lib/api/hooks'
import { AdminAuthContext, useAdminAuth } from './adminSession'
import './Admin.css'

/**
 * Provider sesi admin DEMO (MSW). State sesi hanya di memori aplikasi —
 * tidak disimpan di localStorage (keputusan A-04). Refresh halaman akan
 * memicu GET /auth/me; pada mode demo MSW state-nya hilang sehingga
 * pengguna diminta login lagi. Ini BUKAN autentikasi nyata.
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const meQuery = useMe()
  const loginMutation = useLogin()
  const logoutMutation = useLogout()

  const user = meQuery.data?.data ?? null

  const login = async (email: string, password: string) => {
    const res = await loginMutation.mutateAsync({ email, password })
    queryClient.setQueryData(['auth', 'me'], { data: res.data.user })
  }

  const logout = async () => {
    try {
      await logoutMutation.mutateAsync()
    } finally {
      queryClient.clear()
    }
  }

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        isLoading: meQuery.isLoading,
        login,
        logout,
        isLoggingIn: loginMutation.isPending,
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  )
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAdminAuth()
  const location = useLocation()

  if (isLoading) {
    return (
      <div className="admin-loading" role="status" aria-live="polite">
        Memeriksa sesi demo…
      </div>
    )
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}
