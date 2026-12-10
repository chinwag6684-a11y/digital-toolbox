# Risk Register — Digital Toolbox

| ID | Risiko | Dampak | Mitigasi |
|---|---|---|---|
| R-01 | Scope melebar sebelum MVP selesai | Tinggi | Gate fase dan backlog P0 |
| R-02 | Salah memilih model bisnis | Tinggi | Mulai dari inquiry; validasi pelanggan sebelum payment/subscription |
| R-03 | RLS salah konfigurasi | Kritis | Role matrix dan test akses lintas role/user |
| R-04 | Secret bocor ke frontend/repo | Kritis | Secret manager, scanning, rotasi jika bocor |
| R-05 | Free tier berubah/terlampaui | Sedang-tinggi | Pantau kuota, backup, rencana upgrade/migrasi |
| R-06 | Proyek backend dijeda karena inactivity | Sedang | Monitor status dan prosedur aktivasi; pertimbangkan upgrade saat produksi |
| R-07 | Data pelanggan hilang | Tinggi | Export/backup berkala dan uji restore |
| R-08 | Spam pada inquiry form | Sedang | Rate limit, validasi, anti-spam |
| R-09 | Ketergantungan integrasi eksternal | Sedang | Adapter, timeout, fallback manual |
| R-10 | Coding agent mengubah fondasi tanpa izin | Tinggi | `AGENT_INSTRUCTIONS.md` dan Decision Log |
