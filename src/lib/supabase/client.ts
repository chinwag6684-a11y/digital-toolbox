import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { getSupabaseConfig } from '../env'

let client: SupabaseClient | null = null

/**
 * Singleton Supabase client untuk browser.
 * - Hanya memakai anon/publishable key (keamanan ditegakkan RLS, bukan key).
 * - Mengembalikan null bila env Supabase belum dikonfigurasi, agar aplikasi
 *   tetap berjalan dalam mode demo (data statis + MSW) pada development lokal.
 *   Pemanggil wajib menangani null.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (client) return client
  const config = getSupabaseConfig()
  if (!config) return null
  client = createClient(config.url, config.anonKey)
  return client
}

export function isSupabaseReady(): boolean {
  return getSupabaseClient() !== null
}
