/**
 * @deprecated Digunakan oleh modul lama yang belum bermigrasi ke REST API.
 * Modul baru seharusnya memakai `src/lib/api/client` dengan backend MySQL.
 */
export function getSupabaseClient(): null {
  return null
}

export function isSupabaseReady(): boolean {
  return false
}
