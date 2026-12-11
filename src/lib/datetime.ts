/**
 * D-10: simpan/pertukaran waktu dalam UTC (ISO 8601), tampilkan di UI
 * sebagai Asia/Jakarta (WIB).
 */
export const JAKARTA_TIME_ZONE = 'Asia/Jakarta';

export function formatJakartaDateTime(value: Date | string | number): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '-';

  const formatted = new Intl.DateTimeFormat('id-ID', {
    timeZone: JAKARTA_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} WIB`;
}
