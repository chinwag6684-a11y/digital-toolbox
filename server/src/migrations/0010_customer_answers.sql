-- DigitalBox Migration 0010: Customer answers / intake snapshot
-- Terapkan terhadap database MySQL yang sudah ada (schema.sql + migration 0009).
-- Tidak menghapus data; hanya menambahkan tabel baru dan kolom JSON.
-- Tabel order_details menyimpan jawaban formulir pelanggan (answers) dari checkout,
-- estimasi, dan konfigurasi pekerjaan, terkait satu-satu dengan tabel orders.

-- 1. Tabel order_details (detail order per-kategori, menyimpan intake/estimate/work config)
CREATE TABLE IF NOT EXISTS order_details (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  order_id CHAR(36) NOT NULL UNIQUE,
  intake_snapshot JSON NOT NULL DEFAULT (JSON_OBJECT()),
  estimate_snapshot JSON NULL,
  work_config JSON NOT NULL DEFAULT (JSON_OBJECT()),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_order_details_order (order_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
