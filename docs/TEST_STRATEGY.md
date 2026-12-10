# Test Strategy

## 1. Jenis pengujian
- Unit: utility, validasi, formatter, aturan status.
- Integration: query database, Edge Functions, auth, RLS.
- UI/component: form, loading/error/empty states.
- E2E: katalog → detail → inquiry → admin melihat → status berubah.
- Security: role escalation, akses lintas user, public data exposure, secret scanning.
- Deployment smoke test: halaman utama, route refresh, koneksi backend, inquiry, admin auth.

## 2. Skenario wajib
1. Pengunjung hanya melihat produk published.
2. Pengunjung tidak dapat membaca inquiry milik orang lain.
3. Anonymous user hanya dapat membuat inquiry dengan field yang diizinkan.
4. Customer tidak dapat mengubah role dirinya.
5. Operator tidak dapat melakukan aksi admin yang tidak diizinkan.
6. Admin dapat mengelola produk dan inquiry.
7. Input invalid ditolak server-side.
8. Double submit tidak membuat inquiry ganda bila idempotency diterapkan.
9. Refresh halaman tidak menghilangkan data persisten.
10. Error backend tidak membocorkan stack trace/secret.

## 3. Definition of Done
- Acceptance criteria terpenuhi.
- Test relevan lulus.
- Tidak ada error console kritis.
- Loading, empty, error, success state tersedia.
- RLS/otorisasi diuji untuk fitur data.
- Dokumentasi dan changelog diperbarui.
- Build production berhasil.
