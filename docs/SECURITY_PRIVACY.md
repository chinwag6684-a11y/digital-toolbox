# Security & Privacy Baseline

## 1. Secret management
- Jangan commit `.env`, token, password, service role key, payment secret, atau private API key.
- Sediakan `.env.example` tanpa nilai rahasia.
- Secret hanya digunakan di backend/Edge Functions atau secret manager.
- Jika secret terlanjur ter-commit, cabut/rotasi; menghapus file dari commit terbaru saja tidak cukup.

## 2. Authentication & authorization
- Gunakan provider auth terkelola.
- Terapkan role checks di server/database.
- RLS wajib untuk tabel yang terekspos melalui API.
- Jangan percaya role atau user ID yang dikirim browser.
- Uji akses anonymous, customer, operator, dan admin.

## 3. Data pelanggan
- Kumpulkan hanya data yang dibutuhkan untuk menindaklanjuti permintaan.
- Jangan simpan data kartu pembayaran.
- Hindari menaruh PII di URL, analytics event, atau log.
- Tetapkan masa retensi dan prosedur permintaan penghapusan data sebelum skala produksi.

## 4. Form publik
- Validasi panjang dan tipe input di server.
- Terapkan rate limiting/anti-spam yang sesuai.
- Escape/sanitasi output untuk mencegah XSS.
- Jangan mengizinkan upload file publik tanpa kebutuhan, batas ukuran, dan pemeriksaan tipe.

## 5. Operasional
- Gunakan HTTPS.
- Batasi CORS sesuai domain.
- Audit aksi admin sensitif.
- Periksa advisory dependency dan update terencana.
- Backup harus diuji pemulihannya.
