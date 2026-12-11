import type { DemoUser } from '../api/client'

/**
 * Autentikasi admin memakai Supabase Auth (D-02/D-08).
 * - Sesi tidak dipersist ke localStorage (prinsip A-04/D-19).
 * - Otorisasi data tetap ditentukan RLS di server; modul ini hanya
 *   memeriksa role untuk tampilan/route guard.
 */

export class AdminAuthError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AdminAuthError'
  }
}

async function getClient() {
  const { getSupabaseClient } = await import('../supabase/client')
  const client = getSupabaseClient()
  if (!client) {
    throw new AdminAuthError('Supabase belum dikonfigurasi. Hubungi pengelola platform.')
  }
  return client
}

async function readAdminProfile(userId: string, email: string | undefined): Promise<DemoUser | null> {
  const supabase = await getClient()
  const { data, error } = await supabase
    .from('profiles')
    .select('display_name, role')
    .eq('id', userId)
    .maybeSingle()

  if (error) {
    throw new AdminAuthError('Profil admin belum dapat dibaca. Coba lagi sebentar lagi.')
  }
  if (!data || data.role !== 'admin') return null

  return {
    id: userId,
    name: data.display_name || email || 'Admin',
    email: email ?? '',
    role: 'admin',
  }
}

export async function signInAdmin(email: string, password: string): Promise<DemoUser> {
  const supabase = await getClient()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })

  if (error || !data.user) {
    throw new AdminAuthError('Email atau kata sandi salah. Periksa kembali lalu coba lagi.')
  }

  const profile = await readAdminProfile(data.user.id, data.user.email)
  if (!profile) {
    await supabase.auth.signOut().catch(() => undefined)
    throw new AdminAuthError('Akun ini tidak memiliki akses admin.')
  }

  return profile
}

export async function readCurrentAdmin(): Promise<DemoUser | null> {
  const supabase = await getClient()
  const { data, error } = await supabase.auth.getSession()
  if (error || !data.session?.user) return null

  const profile = await readAdminProfile(data.session.user.id, data.session.user.email)
  if (!profile) {
    await supabase.auth.signOut().catch(() => undefined)
    return null
  }
  return profile
}

export async function signOutAdmin(): Promise<void> {
  const supabase = await getClient()
  await supabase.auth.signOut()
}
