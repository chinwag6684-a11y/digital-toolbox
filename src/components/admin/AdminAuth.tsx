import { useEffect, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useMe, useLogin, useLogout } from '../../lib/api/hooks'
import type { DemoUser } from '../../lib/api/client'
import { isSupabaseConfigured } from '../../lib/env'
import { readCurrentAdmin, signInAdmin, signOutAdmin } from '../../lib/auth/adminAuth'
import { AdminAuthContext, useAdminAuth } from './adminSession'
import './Admin.css'

/**
 * Provider sesi admin.
 * - Dengan env Supabase: Supabase Auth + role dari tabel profiles (RLS).
 * - Tanpa env Supabase (development lokal): MSW demo, hanya di memori.
 * Kredensial demo tidak pernah diimpor pada build produksi (lihat TC-19).
 */
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  if (isSupabaseConfigured()) {
    return <SupabaseAdminAuthProvider>{children}</SupabaseAdminAuthProvider>
  }
  return <DemoAdminAuthProvider>{children}</DemoAdminAuthProvider>
}

function DemoAdminAuthProvider({ children }: { children: ReactNode }) {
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
        mode: 'demo',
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

function SupabaseAdminAuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DemoUser | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoggingIn, setIsLoggingIn] = useState(false)

  useEffect(() => {
    let cancelled = false
    void readCurrentAdmin()
      .then((current) => {
        if (!cancelled) setUser(current)
      })
      .catch(() => {
        if (!cancelled) setUser(null)
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [])

  const login = async (email: string, password: string) => {
    setIsLoggingIn(true)
    try {
      const profile = await signInAdmin(email, password)
      setUser(profile)
    } finally {
      setIsLoggingIn(false)
    }
  }

  const logout = async () => {
    try {
      await signOutAdmin()
    } finally {
      setUser(null)
    }
  }

  return (
    <AdminAuthContext.Provider
      value={{ user, mode: 'supabase', isLoading, login, logout, isLoggingIn }}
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
