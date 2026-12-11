# SECURITY_MATRIX — Digital Toolbox (Phase 3)

**Status:** Final untuk MVP. **D-08 telah diputuskan (delegasi pemilik proyek, 2026-12-11): MVP Admin-only** — tidak ada akun customer dan tidak ada policy operator aktif; kolom Customer/Operator di bawah adalah desain target yang dipertahankan untuk aktivasi kelak, bukan hak akses aktif MVP. Klausa normatif RLS: `DATABASE_SPECIFICATION.md` §6; jalur API: `API_CONTRACT.md`. Catatan 2026-12-11: scope transaksional D-22 (order katalog, Request Layanan, pembayaran manual) disetujui namun **belum diimplementasikan** — tidak ada permukaan serangan/alur pelanggan baru yang aktif dari scope itu hari ini; mekanisme akses status tamu pelanggan tetap terbuka (D-24).

Legenda: **Boleh** · **Tidak** · **—** tidak berlaku/tidak ada akun · **Rencana\*** rekomendasi menunggu D-08.

## 1. Matriks hak akses

| Sumber daya / operasi | Anonim (pengunjung) | Customer | Operator | Admin |
|---|---|---|---|---|
| Melihat kategori aktif | Boleh | — | Boleh | Boleh |
| Membuat/mengubah/mengarsipkan kategori | Tidak | — | Tidak | Boleh |
| Melihat produk `published` | Boleh | — | Boleh | Boleh |
| Melihat produk `draft`/`archived` | Tidak | — | Tidak* | Boleh |
| Membuat/mengubah/mengarsipkan produk & paket | Tidak | — | Tidak* | Boleh |
| Membuat inquiry (form publik) | Boleh (via Edge Function, tervalidasi + rate limit) | — | — | — |
| Membaca daftar/detail inquiry | Tidak | — | Rencana*: Boleh (hanya inquiry, hanya untuk tindak lanjut) | Boleh |
| Mengubah status inquiry / memberi catatan | Tidak | — | Rencana*: Boleh | Boleh |
| Menugaskan (`assigned_to`) inquiry | Tidak | — | Rencana*: Tidak (hanya admin pada MVP) | Boleh |
| Membaca riwayat `inquiry_events` | Tidak | — | Rencana*: Boleh (read-only) | Boleh |
| Melihat profil sendiri | — (belum login) | — | Boleh (milik sendiri) | Boleh (milik sendiri) |
| Mengubah nama tampilan sendiri | — | — | Boleh (kolom display_name saja) | Boleh |
| Mengubah `role` siapa pun (termasuk diri sendiri) | Tidak | — | Tidak | Boleh (melalui mekanisme terkontrol, bukan UI publik) |
| Pengaturan sistem non-secret | Tidak | — | Tidak | Boleh |
| Secret (`service_role`, kredensial lain) | Tidak — tidak pernah di browser | Tidak | Tidak | Tidak di browser; hanya secret manager/Edge Functions oleh pengelola platform |
| File storage pelanggan | Tidak ada bucket pada MVP (§7 DATABASE_SPECIFICATION) | — | — | — (bucket private bila kebutuhan disetujui) |

\* Kolom **Operator** adalah rekomendasi Phase 3. Apabila D-08 diputus "tanpa operator pada MVP", seluruh sel operator menjadi **Tidak** dan policy cukup memeriksa `is_admin()`; fungsi `is_operator_or_admin()` tetap disiapkan agar penambahan operator kelak tidak memerlukan perubahan skema.

## 2. Posisi customer pada MVP

Tidak ada akun customer, registrasi, atau portal pelanggan pada MVP inquiry-first: pengunjung anonim mengirim inquiry dan menerima `reference_code`; tindak lanjut terjadi di luar sistem pada tahap ini (kontak yang diberikan pengunjung). Konsekuensi keamanan yang disengaja:

- Tidak ada sesi pelanggan yang perlu dilindungi; permukaan serangan akun publik (credential stuffing, reset password) tidak dibuka.
- Inquiry **tidak dapat dibaca publik dengan menebak** `reference_code` — tidak ada endpoint publik untuk membaca inquiry sama sekali.
- Akun customer (BR-06, P1) beserta policy "hanya milik sendiri" adalah pekerjaan pasca-MVP setelah D-08 diputus; kolom Customer pada matriks akan diaktifkan saat itu.

## 3. Penegakan teknis (wajib)

1. **RLS pada semua tabel** dengan policy sesuai §1 sejak migration pertama (`DATABASE_SPECIFICATION.md` §6). Menyembunyikan menu/tombol bukan otorisasi.
2. Fungsi pembantu `is_admin()` dan `is_operator_or_admin()` (`SECURITY DEFINER`, membaca `profiles.role` milik `auth.uid()`), dipakai seluruh policy admin/operator.
3. `role` tidak dapat diubah oleh pemilik profil: policy UPDATE `profiles` membatasi kolom yang dapat diubah pengguna non-admin; perubahan role oleh admin dilakukan melalui jalur terkontrol dan tercatat manual pada catatan operasional.
4. Satu-satunya jalur tulis publik adalah Edge Function `create-inquiry` memakai service role **setelah** validasi, rate limit, dan verifikasi produk/paket (§2.4 `API_CONTRACT.md`).
5. Anon/publishable key hanya aman karena RLS; service role key tidak pernah berada di frontend, repository, atau log (D-13).
6. CORS dibatasi origin terdaftar; tidak ada `*` pada environment production.

## 4. Verifikasi (kriteria lulus DT-005)

Setiap sel "Tidak" pada matriks wajib dibuktikan dengan uji akses negatif pada project dev sebelum dianggap selesai, mengacu skenario wajib `TEST_STRATEGY.md` §2:

- Anonim tidak dapat membaca produk draft/archived dan tidak dapat membaca inquiry dalam bentuk apa pun (query langsung PostgREST).
- Anonim tidak dapat INSERT/UPDATE/DELETE pada tabel mana pun (termasuk meniru badan request admin).
- User login non-admin tidak dapat mengakses data admin; pengguna tidak dapat mengubah `role`-nya sendiri.
- Pembuatan inquiry hanya berhasil melalui Edge Function dengan payload valid; payload dengan `status`/`reference_code` dari klien diabaikan/ditolak.

Hasil uji dicatat pada `TEST_RESULTS.md` saat implementasi Fase 1 jalan (DT-005). Kegagalan satu skenario keamanan memblokir gate Fase 1 roadmap.

## 5. Keputusan terbuka terkait matriks

| ID | Keputusan | Dampak pada matriks |
|---|---|---|
| D-08 | **TERPUTUS (delegasi 2026-12-11): MVP Admin-only**, customer pasca-MVP, operator disiapkan nonaktif | Kolom Customer/Operator tetap tertulis sebagai desain target; policy MVP hanya menerapkan kolom Anonim + Admin. Aktivasi operator/customer kelak cukup mengaktifkan policy terkait tanpa perubahan skema |
| D-06 | Metode pembayaran (pasca-MVP) | Kelak menambah resource pembayaran dengan matriks baru — tidak dibuat sekarang |
