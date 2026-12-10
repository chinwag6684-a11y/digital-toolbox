# Decision Log — Digital Toolbox

Status: baseline awal. Keputusan berstatus PROPOSED belum boleh dianggap final.

| ID | Topik | Keputusan awal | Status |
|---|---|---|---|
| D-01 | Frontend | React + Vite + TypeScript, pertahankan repository existing bila layak | PROPOSED |
| D-02 | Backend/database | Supabase PostgreSQL + Auth + Storage | PROPOSED |
| D-03 | Hosting frontend | Cloudflare Pages free tier untuk MVP | PROPOSED |
| D-04 | Source control | GitHub | PROPOSED |
| D-05 | Model bisnis | Katalog + inquiry/consultation terlebih dahulu | PROPOSED |
| D-06 | Pembayaran online | Ditunda sampai alur penjualan dan legal/operasional jelas | OPEN |
| D-07 | Multi-tenant | Tidak masuk MVP | PROPOSED |
| D-08 | Role | Admin, operator, customer; sederhanakan bila MVP belum perlu akun customer | OPEN |
| D-09 | Currency | IDR sebagai default awal; konfirmasi kebutuhan multi-currency | OPEN |
| D-10 | Timezone | Simpan UTC; tampilan Asia/Jakarta untuk operasi Indonesia | PROPOSED |
| D-11 | File storage | Supabase Storage; bucket private untuk file pelanggan | PROPOSED |
| D-12 | Deployment | Static frontend + managed backend, tanpa Laravel/VPS pada tahap awal | PROPOSED |
| D-13 | Secrets | Hanya server/secret manager; tidak ada secret privat di frontend/repo | LOCKED |
| D-14 | Data persistence | Database sebagai source of truth; localStorage hanya untuk preferensi UI non-kritis | LOCKED |
| D-15 | Scope | MVP dahulu; modul lanjutan masuk roadmap setelah gate | LOCKED |

## Aturan perubahan
- Setiap keputusan memiliki ID.
- Perubahan keputusan harus mencatat alasan, dampak, tanggal, dan keputusan pengganti.
- Jangan menghapus keputusan lama; tandai `SUPERSEDED` dan tautkan ke keputusan baru.
