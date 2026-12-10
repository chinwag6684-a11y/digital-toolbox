# Digital Toolbox — Project Documentation

Dokumentasi ini adalah sumber acuan proyek (source of truth) untuk analisis, desain, implementasi, pengujian, dan deployment Digital Toolbox.

## Aturan utama
1. Baca `PROJECT_BRIEF.md`, `DECISION_LOG.md`, `ARCHITECTURE.md`, dan `AGENT_INSTRUCTIONS.md` sebelum mengubah kode.
2. Jika implementasi bertentangan dengan dokumen, hentikan perubahan dan ajukan pembaruan keputusan terlebih dahulu.
3. Jangan mengarang kebutuhan, tabel, endpoint, status, atau aturan bisnis yang belum disepakati.
4. Setiap perubahan penting harus memperbarui dokumentasi terkait.
5. Fitur tidak dianggap selesai hanya karena UI tampil. Harus ada validasi, penyimpanan data yang benar, pengujian, dan acceptance criteria yang lulus.

## Dokumen
- `PROJECT_BRIEF.md` — visi, tujuan, pengguna, masalah, ruang lingkup.
- `BRD_SRS.md` — kebutuhan bisnis dan kebutuhan sistem.
- `ARCHITECTURE.md` — arsitektur aplikasi dan deployment.
- `DATA_MODEL.md` — entitas dan aturan data tingkat awal.
- `API_CONTRACT.md` — standar dan kontrak API/integrasi.
- `UI_BLUEPRINT.md` — navigasi, halaman, komponen, dan state UI.
- `DECISION_LOG.md` — keputusan teknis/bisnis dan statusnya.
- `ROADMAP.md` — fase, prioritas, dan gate.
- `BACKLOG.md` — pekerjaan terurut dengan acceptance criteria.
- `TEST_STRATEGY.md` — strategi QA dan definisi selesai.
- `SECURITY_PRIVACY.md` — keamanan, privasi, dan pengelolaan secret.
- `DEPLOYMENT_RUNBOOK.md` — build, deploy, rollback, backup, pemulihan.
- `AGENT_INSTRUCTIONS.md` — kontrak kerja CodeGeeX/coding agent.
- `RISK_REGISTER.md` — risiko dan mitigasi.
- `CHANGELOG.md` — catatan perubahan proyek.

## Status dokumen
Dokumen ini adalah **baseline awal**, bukan spesifikasi final. Bagian bertanda `TBD` wajib diputuskan sebelum fitur terkait diimplementasikan.
