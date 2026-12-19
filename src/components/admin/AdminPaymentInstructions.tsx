import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { PAYMENT_METHODS, type PaymentInstruction, type PaymentMethod } from '../../lib/orders/orders'
import { listAdminInstructions, saveAdminInstruction } from '../../lib/orders/adminApi'
import './Admin.css'

/**
 * Pengaturan panduan/instruksi pembayaran manual (DANA/OVO/QRIS).
 * Dipindah dari halaman order ke menu Pengaturan agar halaman Orderan
 * hanya berisi pekerjaan order. Instruksi aktif tampil ke pelanggan
 * saat memilih metode pembayaran; snapshot tersimpan pada setiap order.
 */
export function AdminPaymentInstructions() {
  const queryClient = useQueryClient()
  const [notice, setNotice] = useState<string | null>(null)
  const [instructionDrafts, setInstructionDrafts] = useState<Record<string, PaymentInstruction>>({})
  const [prevInstructionsData, setPrevInstructionsData] = useState<PaymentInstruction[] | undefined>(undefined)

  const instructionsQuery = useQuery({ queryKey: ['admin', 'payment-instructions'], queryFn: listAdminInstructions })
  const instructions = instructionsQuery.data ?? []

  // Pola sinkronisasi render (sama seperti pola editor lain): draft
  // mengikuti data instruksi terbaru dari query.
  if (instructionsQuery.data !== prevInstructionsData) {
    setPrevInstructionsData(instructionsQuery.data)
    if (instructionsQuery.data) {
      setInstructionDrafts(
        Object.fromEntries(instructionsQuery.data.map((row) => [row.method, { ...row }])),
      )
    }
  }

  async function handleSaveInstruction(method: PaymentMethod) {
    const draft = instructionDrafts[method]
    if (!draft) return
    setNotice(null)
    try {
      const saved = await saveAdminInstruction(method, {
        accountLabel: draft.accountLabel,
        accountDetail: draft.accountDetail,
        instructions: draft.instructions,
        isActive: draft.isActive,
      })
      setInstructionDrafts((prev) => ({ ...prev, [method]: { ...saved } }))
      setNotice(`Instruksi ${method.toUpperCase()} disimpan.`)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'payment-instructions'] })
    } catch (error) {
      setNotice(error instanceof Error ? error.message : 'Instruksi belum dapat disimpan.')
    }
  }

  if (instructionsQuery.isLoading) {
    return (
      <section className="admin-card" aria-label="Instruksi pembayaran">
        <h2 className="admin-card-title">Instruksi pembayaran manual</h2>
        <p className="admin-card-text" role="status">Memuat instruksi pembayaran…</p>
      </section>
    )
  }

  if (instructionsQuery.isError) {
    return (
      <section className="admin-card" aria-label="Instruksi pembayaran">
        <h2 className="admin-card-title">Instruksi pembayaran manual</h2>
        <p className="admin-card-text" role="alert">
          Instruksi pembayaran belum dapat dimuat.{' '}
          <button type="button" className="admin-toggle-btn" onClick={() => void instructionsQuery.refetch()}>
            Coba Lagi
          </button>
        </p>
      </section>
    )
  }

  return (
    <section className="admin-card" aria-label="Instruksi pembayaran">
      <h2 className="admin-card-title">Instruksi pembayaran manual</h2>
      <p className="admin-card-text">
        Diisi dari data pembayaran pemilik. Metode tanpa instruksi aktif tidak dapat dipilih
        pelanggan. Jangan tulis kredensial atau secret di sini — hanya nomor/label kanal
        pembayaran yang memang ditampilkan ke pelanggan.
      </p>
      {notice && (
        <p role="status" className="admin-card-text" aria-live="polite">{notice}</p>
      )}
      {PAYMENT_METHODS.map((option) => {
        const draft = instructionDrafts[option.value]
        const current = instructions.find((row) => row.method === option.value)
        const value = draft ?? current
        return (
          <div key={option.value}>
            <h3 className="admin-card-title">{option.label}</h3>
            <div className="admin-filters">
              <label>
                Label akun
                <input
                  value={value?.accountLabel ?? ''}
                  onChange={(e) =>
                    setInstructionDrafts((prev) => ({
                      ...prev,
                      [option.value]: {
                        method: option.value,
                        accountLabel: e.target.value,
                        accountDetail: prev[option.value]?.accountDetail ?? '',
                        instructions: prev[option.value]?.instructions ?? '',
                        isActive: prev[option.value]?.isActive ?? true,
                        updatedAt: prev[option.value]?.updatedAt ?? '',
                      },
                    }))
                  }
                  placeholder="Mis. DANA — DigitalBox"
                />
              </label>
              <label>
                Nomor / detail QRIS
                <input
                  value={value?.accountDetail ?? ''}
                  onChange={(e) =>
                    setInstructionDrafts((prev) => ({
                      ...prev,
                      [option.value]: {
                        method: option.value,
                        accountLabel: prev[option.value]?.accountLabel ?? '',
                        accountDetail: e.target.value,
                        instructions: prev[option.value]?.instructions ?? '',
                        isActive: prev[option.value]?.isActive ?? true,
                        updatedAt: prev[option.value]?.updatedAt ?? '',
                      },
                    }))
                  }
                  placeholder="Diisi pemilik"
                />
              </label>
              <label>
                Teks instruksi
                <input
                  value={value?.instructions ?? ''}
                  onChange={(e) =>
                    setInstructionDrafts((prev) => ({
                      ...prev,
                      [option.value]: {
                        method: option.value,
                        accountLabel: prev[option.value]?.accountLabel ?? '',
                        accountDetail: prev[option.value]?.accountDetail ?? '',
                        instructions: e.target.value,
                        isActive: prev[option.value]?.isActive ?? true,
                        updatedAt: prev[option.value]?.updatedAt ?? '',
                      },
                    }))
                  }
                  placeholder="Transfer tepat sampai nominal order, lalu unggah bukti."
                />
              </label>
              <label>
                Aktif
                <input
                  type="checkbox"
                  checked={value?.isActive ?? false}
                  onChange={(e) =>
                    setInstructionDrafts((prev) => ({
                      ...prev,
                      [option.value]: {
                        method: option.value,
                        accountLabel: prev[option.value]?.accountLabel ?? '',
                        accountDetail: prev[option.value]?.accountDetail ?? '',
                        instructions: prev[option.value]?.instructions ?? '',
                        isActive: e.target.checked,
                        updatedAt: prev[option.value]?.updatedAt ?? '',
                      },
                    }))
                  }
                />
              </label>
              <button
                type="button"
                className="admin-toggle-btn"
                onClick={() => void handleSaveInstruction(option.value)}
              >
                Simpan {option.label}
              </button>
            </div>
          </div>
        )
      })}
    </section>
  )
}
