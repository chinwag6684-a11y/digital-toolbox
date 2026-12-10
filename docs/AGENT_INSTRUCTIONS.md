# Coding Agent Instructions — Digital Toolbox

Berlaku untuk CodeGeeX dan coding agent lain.

## 1. Wajib dibaca
Sebelum coding, baca:
1. `README.md`
2. `PROJECT_BRIEF.md`
3. `BRD_SRS.md`
4. `ARCHITECTURE.md`
5. `DECISION_LOG.md`
6. `ROADMAP.md`
7. Dokumen modul yang sedang dikerjakan.

## 2. Aturan kerja
- Audit repository sebelum mengubah struktur atau mengganti library.
- Pertahankan desain dan komponen yang sudah benar.
- Jangan mengganti stack, framework, database, atau hosting tanpa persetujuan dan pembaruan Decision Log.
- Jangan membuat seluruh aplikasi dalam satu task.
- Kerjakan satu task backlog per iterasi.
- Sebelum mengedit, laporkan rencana file yang akan dibuat/diubah.
- Jangan menghapus file atau mengubah konfigurasi global tanpa alasan yang jelas.
- Jangan membuat data demo seolah-olah data produksi.
- Jangan membuat tombol/menu palsu yang terlihat aktif tetapi tidak berfungsi.
- Jangan menaruh secret di source code, browser, log, atau repository.
- Semua akses tabel harus mempertimbangkan RLS dan role.
- Semua input penting divalidasi di server.
- Perubahan schema harus melalui migration.
- Jangan melakukan destructive migration tanpa persetujuan eksplisit dan rencana backup.

## 3. Siklus setiap task
1. Baca requirement dan acceptance criteria.
2. Periksa file dan dependensi terkait.
3. Jelaskan rencana singkat.
4. Implementasikan perubahan minimum yang diperlukan.
5. Jalankan lint, typecheck, test, dan build yang tersedia.
6. Perbaiki kegagalan yang disebabkan perubahan.
7. Laporkan file yang berubah, hasil test, risiko, dan pekerjaan tersisa.
8. Perbarui dokumen terkait bila keputusan/kontrak berubah.

## 4. Batasan
- Jangan mengklaim fitur selesai jika hanya UI/mock.
- Jangan mengubah acceptance criteria agar implementasi terlihat lulus.
- Jangan mengarang API pihak ketiga.
- Jangan menonaktifkan RLS untuk mengatasi error.
- Jangan menggunakan `service_role` key di frontend.
- Jangan melakukan deploy produksi tanpa persetujuan.

## 5. Format laporan
- Ringkasan implementasi
- File dibuat/diubah
- Migration/database changes
- Test yang dijalankan dan hasilnya
- Acceptance criteria: lulus/gagal
- Risiko atau blocker
- Langkah berikutnya
