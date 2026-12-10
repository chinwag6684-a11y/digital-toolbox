# Backlog — MVP

Status diperbarui pada finalisasi Phase 2 (2026-12-11) berdasarkan `AUDIT_REPORT.md`. Rincian backlog implementasi per task (scope, file, risiko) disusun pada Phase 4.

| ID | Task | Prioritas | Status | Acceptance criteria |
|---|---|---|---|---|
| DT-001 | Audit repository existing | P0 | ✅ Selesai 2026-12-11 | Stack, entry points, dependencies, build dan struktur tercatat di `AUDIT_REPORT.md` |
| DT-002 | Finalisasi keputusan D-01 s/d D-12 | P0 | ✅ Selesai 2026-12-11 | D-02 Supabase dan D-05 inquiry-first LOCKED atas keputusan pemilik proyek; D-06/D-08/D-09 tetap OPEN; konflik log lama diselesaikan via D-16 s.d. D-19 |
| DT-003 | Setup environment dan `.env.example` | P0 | 🟡 Sebagian | `src/lib/env.ts` + test ada; `.env.example` **belum dibuat** — acceptance belum terpenuhi |
| DT-004 | Setup Supabase project dan schema awal | P0 | ⚪ Belum | Migration dapat dijalankan ulang dengan aman di environment dev (arah backend kini dikunci mengikuti D-02) |
| DT-005 | Implementasi RLS dan role matrix | P0 | ⚪ Belum | Test membuktikan akses publik/admin sesuai matriks (membutuhkan keputusan D-08 di Phase 3) |
| DT-006 | Public layout dan navigation | P0 | 🟡 Demo | Layout publik berfungsi sebagai demo; belum terhubung data nyata |
| DT-007 | Kategori dan katalog produk | P0 | 🟡 Demo | Hanya produk published tampil ke publik — versi demo memakai penanda `isActive` data lokal |
| DT-008 | Halaman detail produk | P0 | 🟡 Demo | Informasi dan CTA sesuai data database — versi demo memakai data lokal |
| DT-009 | Inquiry form | P0 | ⚪ Belum | Validasi server, data tersimpan, reference code muncul |
| DT-010 | Admin product/category CRUD | P0 | 🟡 Demo parsial | Admin dapat create/edit/archive; non-admin ditolak — saat ini hanya toggle aktif demo dan proteksi simulasi browser |
| DT-011 | Admin inquiry workflow | P0 | ⚪ Belum | Status dan event perubahan tercatat |
| DT-012 | QA, smoke test, deployment | P0 | ⚪ Belum | Gate Fase 3 lulus dan runbook diperbarui |

Task baru harus memiliki scope kecil, file yang boleh diubah, dependency, dan acceptance criteria.
