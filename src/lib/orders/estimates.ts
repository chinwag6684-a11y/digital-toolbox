import type { InvitationEstimate, VendorSla } from './invitations'

/**
 * Mesin estimasi undangan (D-23): hanya menghasilkan tanggal bila data
 * konfigurasi (SLA vendor, tier kuantitas, masa berlaku SLA, kapasitas,
 * data transit) lengkap dan masih berlaku. Bila tidak lengkap, hasilnya
 * `null` disertai alasan berbahasa pelanggan — tidak ada tanggal yang
 * dijanjikan tanpa dukungan data.
 * Tanggal dihitung dari pembayaran produk terverifikasi + data lengkap;
 * waktu tunggu balasan pelanggan tidak dihitung sebagai pengerjaan.
 */

function toYmd(date: Date): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function parseYmd(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0))
}

function formatYmd(date: Date): string {
  return toYmd(new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()))
}

function addCalendarDays(ymd: string, days: number): string {
  const date = parseYmd(ymd)
  date.setUTCDate(date.getUTCDate() + days)
  return formatYmd(date)
}

/** ISO weekday: 1=Senin ... 7=Minggu. */
function isoWeekday(ymd: string): number {
  return ((parseYmd(ymd).getUTCDay() + 6) % 7) + 1
}

function isWorkday(ymd: string, closedWeekdays: number[], holidays: Set<string>): boolean {
  return !closedWeekdays.includes(isoWeekday(ymd)) && !holidays.has(ymd)
}

export function addWorkdays(
  startYmd: string,
  workdays: number,
  closedWeekdays: number[],
  holidays: string[],
): string {
  const holidaySet = new Set(holidays)
  let current = startYmd
  let remaining = Math.max(0, Math.floor(workdays))
  // Hari mulai harus hari kerja: maju ke hari kerja berikutnya dulu.
  while (!isWorkday(current, closedWeekdays, holidaySet)) {
    current = addCalendarDays(current, 1)
  }
  while (remaining > 0) {
    current = addCalendarDays(current, 1)
    if (isWorkday(current, closedWeekdays, holidaySet)) remaining -= 1
  }
  return current
}

export interface EstimateInput {
  now: Date
  kind: 'digital' | 'print'
  designWorkdays: number | null
  sla: VendorSla | null
  quantity: number | null
  tierMatched: boolean
}

export function computeInvitationEstimate(input: EstimateInput): InvitationEstimate {
  const reasons: string[] = []
  const assumptions: string[] = [
    'Dihitung sejak pembayaran produk terverifikasi dan data pesanan lengkap.',
    'Waktu menunggu balasan atau persetujuan Anda tidak dihitung sebagai waktu pengerjaan.',
  ]
  const sla = input.sla
  const closedWeekdays = sla?.closedWeekdays ?? []
  const holidays = sla?.holidays ?? []

  let startYmd = toYmd(input.now)
  if (sla?.cutoffHour != null) {
    assumptions.push(
      `Pemesanan melewati cutoff pukul ${String(sla.cutoffHour).padStart(2, '0')}.00 dihitung mulai hari kerja berikutnya.`,
    )
    if (input.now.getHours() >= sla.cutoffHour) {
      startYmd = addCalendarDays(startYmd, 1)
    }
  }

  let previewReadyDate: string | null = null
  if (input.designWorkdays == null || input.designWorkdays < 0) {
    reasons.push('Estimasi preview desain belum dikonfigurasi admin.')
  } else {
    previewReadyDate = addWorkdays(startYmd, input.designWorkdays, closedWeekdays, holidays)
  }

  let productionReadyDate: string | null = null
  let shipDate: string | null = null
  let arrivalFrom: string | null = null
  let arrivalTo: string | null = null
  let productionComplete = false
  let transitComplete = false

  if (input.kind === 'print') {
    if (!input.tierMatched) {
      reasons.push(
        'Jumlah pesanan berada di luar tier harga/SLA yang terkonfigurasi — admin perlu mengonfirmasi jadwal produksi.',
      )
    }
    if (!sla) {
      reasons.push('Data SLA vendor untuk kuantitas ini belum tersedia — admin perlu mengonfirmasi jadwal produksi.')
    } else {
      if (!sla.verifiedAt || !sla.validUntil) {
        reasons.push('SLA vendor belum diverifikasi pemilik — admin perlu mengonfirmasi jadwal produksi.')
      } else if (input.now.getTime() > new Date(sla.validUntil).getTime()) {
        reasons.push('SLA vendor sudah kedaluwarsa — admin perlu memverifikasi ulang jadwal produksi.')
      }
      if (sla.capacityQty != null && input.quantity != null && input.quantity > sla.capacityQty) {
        reasons.push(
          `Jumlah pesanan melewati kapasitas vendor terkonfigurasi (${sla.capacityQty} pieces) — admin perlu mengonfirmasi jadwal.`,
        )
      }
    }

    if (previewReadyDate && sla && input.tierMatched && sla.verifiedAt && sla.validUntil
      && input.now.getTime() <= new Date(sla.validUntil).getTime()
      && (sla.capacityQty == null || input.quantity == null || input.quantity <= sla.capacityQty)) {
      productionComplete = true
      const productionDays = sla.productionWorkdays + sla.bufferDays
      productionReadyDate = addWorkdays(previewReadyDate, productionDays, closedWeekdays, holidays)
      shipDate = productionReadyDate
      assumptions.push('Estimasi produksi mengasumsikan proof final disetujui pada hari preview siap.')
      if (sla.transitDays != null) {
        transitComplete = true
        arrivalFrom = addCalendarDays(shipDate, sla.transitDays)
        arrivalTo = addCalendarDays(shipDate, sla.transitDays + 2)
        assumptions.push('Rentang tiba memakai estimasi transit kurir terkonfigurasi (hari kalender).')
      } else {
        reasons.push('Estimasi transit kurir belum tersedia untuk wilayah Anda — admin akan mengonfirmasi setelah ongkir ditetapkan.')
      }
    }
  }

  return {
    previewReadyDate,
    productionReadyDate,
    shipDate,
    arrivalFrom,
    arrivalTo,
    productionComplete,
    transitComplete,
    reasons,
    assumptions,
  }
}
