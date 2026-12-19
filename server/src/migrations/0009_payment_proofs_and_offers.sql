-- DigitalBox Migration 0009: Payment proofs + consultation offer flow
-- Terapkan terhadap database MySQL yang sudah ada (schema.sql versi sebelumnya).
-- Tidak menghapus data; hanya menambahkan tabel dan kolom baru.

-- 1. Tabel payment_proofs (bukti transfer pelanggan)
CREATE TABLE IF NOT EXISTS payment_proofs (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  order_id CHAR(36) NOT NULL,
  order_code VARCHAR(50) NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  content_type VARCHAR(100) NOT NULL,
  size_bytes INT NOT NULL,
  storage_path VARCHAR(500) NOT NULL,
  status ENUM('submitted', 'verified', 'rejected') NOT NULL DEFAULT 'submitted',
  review_note TEXT,
  reviewed_by CHAR(36),
  reviewed_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES profiles(id) ON DELETE SET NULL,
  INDEX idx_payment_proofs_order (order_id),
  INDEX idx_payment_proofs_code (order_code),
  INDEX idx_payment_proofs_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Kolom offer flow pada tabel orders (konsultasi → penawaran → persetujuan → pembayaran)
ALTER TABLE orders
  ADD COLUMN offer_amount DECIMAL(12,2) NULL AFTER total_amount,
  ADD COLUMN offer_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending' AFTER offer_amount,
  ADD COLUMN customer_approved_at TIMESTAMP NULL AFTER offer_status;

-- 3. Index untuk offer_status
CREATE INDEX idx_orders_offer_status ON orders(offer_status);
