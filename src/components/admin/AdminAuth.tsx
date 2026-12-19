import { useEffect, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useMe, useLogin, useLogout } from '../../lib/api/hooks'
import {
  clearAdminSession,
  isAdminSessionExpired,
  touchAdminSession,
} from '../../lib/auth/sessionExpiry'
import { signInAdmin } from '../../lib/auth/adminAuth'
import { AdminAuthContext, useAdminAuth } from './adminSession'
import './Admin.css'

/**
 * Logout otomatis saat sesi admin melewati masa berlaku (idle 3 jam,
 * maks. 12 jam). Aktivitas pengguna memperpanjang sesi (throttle 60 dtk).
 */
function useAdminSessionTimeout(active: boolean, onExpire: () => void) {
  useEffect(() => {
    if (!active) return
    let lastTouch = 0
    const onActivity = () => {
      const now = Date.now()
      if (now - lastTouch < 60_000) return
      lastTouch = now
      touchAdminSession(now)
    }
    const timer = window.setInterval(() => {
      if (isAdminSessionExpired()) onExpire()
    }, 30_000)
    window.addEventListener('pointerdown', onActivity, { passive: true })
    window.addEventListener('keydown', onActivity)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener('pointerdown', onActivity)
      window.removeEventListener('keydown', onActivity)
    }
  }, [active, onExpire])
}

/**
 * Provider sesi admin menggunakan REST API (backend Cloudflare Worker + D1).
 * Sesi disimpan di sessionStorage dengan masa berlaku terbatas.
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  return <ApiAdminAuthProvider>{children}</ApiAdminAuthProvider>
}

function ApiAdminAuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const meQuery = useMe()
  const loginMutation = useLogin()
  const logoutMutation = useLogout()

  const user = meQuery.data?.data ?? null

  const login = async (email: string, password: string) => {
    const profile = await signInAdmin(email, password)
    queryClient.setQueryData(['auth', 'me'], { data: profile })
  }

  const logout = async () => {
    clearAdminSession()
    try {
      await logoutMutation.mutateAsync()
    } finally {
      queryClient.clear()
    }
  }

  useAdminSessionTimeout(Boolean(user), () => {
    void logout()
  })

  return (
    <AdminAuthContext.Provider
      value={{
        user,
        mode: 'api',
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
        Memeriksa sesi admin…
      </div>
    )
  }

  if (!user || user.role !== 'admin') {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  return <>{children}</>
}
