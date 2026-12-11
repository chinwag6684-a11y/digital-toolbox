import { createContext, useContext } from 'react'
import type { DemoUser } from '../../lib/api/client'

export type AdminAuthMode = 'demo' | 'supabase'

export interface AdminAuthContextValue {
  user: DemoUser | null
  mode: AdminAuthMode
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  isLoggingIn: boolean
}

export const AdminAuthContext = createContext<AdminAuthContextValue | null>(null)

export function useAdminAuth(): AdminAuthContextValue {
  const ctx = useContext(AdminAuthContext)
  if (!ctx) {
    throw new Error('useAdminAuth harus dipakai di dalam <AdminAuthProvider>')
  }
  return ctx
}
