-- DigitalBox MySQL Schema (converted from Supabase/PostgreSQL migrations)
-- Run this against your MySQL database to initialize the schema.

CREATE DATABASE IF NOT EXISTS digitalbox CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE digitalbox;

-- Profiles / admin users
CREATE TABLE IF NOT EXISTS profiles (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  display_name VARCHAR(255),
  role ENUM('admin', 'customer') NOT NULL DEFAULT 'customer',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Products
CREATE TABLE IF NOT EXISTS products (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL UNIQUE,
  short_description TEXT,
  description TEXT,
  product_type VARCHAR(50) NOT NULL DEFAULT 'digital',
  target_industries JSON NOT NULL DEFAULT (JSON_ARRAY()),
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  ebook_details JSON,
  undangan_desain_details JSON,
  website_details JSON,
  sales_model VARCHAR(50),
  fulfillment_type VARCHAR(50),
  sku VARCHAR(100),
  published_at TIMESTAMP NULL DEFAULT NULL,
  status ENUM('draft', 'published', 'archived') NOT NULL DEFAULT 'draft',
  category_id CHAR(36) NOT NULL,
  template_id CHAR(36),
  template_version INT,
  form_template_id CHAR(36),
  form_template_version INT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
  INDEX idx_products_category (category_id),
  INDEX idx_products_status (status),
  INDEX idx_products_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Product plans
CREATE TABLE IF NOT EXISTS product_plans (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  product_id CHAR(36) NOT NULL,
  name VARCHAR(255) NOT NULL,
  billing_type ENUM('one_time', 'monthly', 'yearly', 'custom_quote') NOT NULL DEFAULT 'one_time',
  price_amount DECIMAL(12,2),
  currency_code CHAR(3) NOT NULL DEFAULT 'IDR',
  features JSON NOT NULL DEFAULT (JSON_ARRAY()),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_product_plans_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Inquiries
CREATE TABLE IF NOT EXISTS inquiries (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  reference_code VARCHAR(50) NOT NULL UNIQUE,
  product_id CHAR(36),
  plan_id CHAR(36),
  contact_name VARCHAR(255) NOT NULL,
  business_name VARCHAR(255),
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  message TEXT NOT NULL,
  status ENUM('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost') NOT NULL DEFAULT 'new',
  assigned_to CHAR(36),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  FOREIGN KEY (plan_id) REFERENCES product_plans(id) ON DELETE SET NULL,
  FOREIGN KEY (assigned_to) REFERENCES profiles(id) ON DELETE SET NULL,
  INDEX idx_inquiries_status (status),
  INDEX idx_inquiries_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Inquiry events (append-only history)
CREATE TABLE IF NOT EXISTS inquiry_events (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  inquiry_id CHAR(36) NOT NULL,
  actor_id CHAR(36),
  old_status ENUM('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost'),
  new_status ENUM('new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost') NOT NULL,
  note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (inquiry_id) REFERENCES inquiries(id) ON DELETE CASCADE,
  FOREIGN KEY (actor_id) REFERENCES profiles(id) ON DELETE SET NULL,
  INDEX idx_inquiry_events_inquiry (inquiry_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Ebook orders
CREATE TABLE IF NOT EXISTS ebook_orders (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  order_code VARCHAR(50) NOT NULL UNIQUE,
  access_token_hash CHAR(64) NOT NULL UNIQUE,
  product_id CHAR(36) NOT NULL,
  customer_name VARCHAR(255) NOT NULL,
  customer_email VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(50),
  amount DECIMAL(12,2) NOT NULL,
  currency_code CHAR(3) NOT NULL DEFAULT 'IDR',
  payment_status ENUM('pending', 'verified', 'rejected', 'expired') NOT NULL DEFAULT 'pending',
  fulfillment_status ENUM('pending', 'delivered', 'failed') NOT NULL DEFAULT 'pending',
  payment_proof_url VARCHAR(500),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_ebook_orders_code (order_code),
  INDEX idx_ebook_orders_token_hash (access_token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Payment instructions
CREATE TABLE IF NOT EXISTS payment_instructions (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  method VARCHAR(50) NOT NULL,
  account_label VARCHAR(255) NOT NULL,
  account_detail VARCHAR(255) NOT NULL,
  instructions TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Orders (ebook + generic + invitation)
CREATE TABLE IF NOT EXISTS orders (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  order_code VARCHAR(50) NOT NULL UNIQUE,
  access_token_hash CHAR(64) NOT NULL UNIQUE,
  product_id CHAR(36),
  payment_method VARCHAR(50),
  customer_name VARCHAR(255) NOT NULL,
  customer_email VARCHAR(255),
  customer_whatsapp VARCHAR(50),
  website VARCHAR(500),
  kind ENUM('product', 'shipping') NOT NULL DEFAULT 'product',
  design_id CHAR(36),
  quantity INT,
  total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
  offer_amount DECIMAL(12,2),
  offer_status ENUM('pending', 'approved', 'rejected') NOT NULL DEFAULT 'pending',
  customer_approved_at TIMESTAMP NULL,
  payment_status ENUM('pending', 'proof_submitted', 'verified', 'rejected', 'expired') NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL,
  INDEX idx_orders_code (order_code),
  INDEX idx_orders_token_hash (access_token_hash),
  INDEX idx_orders_offer_status (offer_status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Payment proof files (bukti transfer)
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

-- Invitation designs
CREATE TABLE IF NOT EXISTS invitation_designs (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  product_id CHAR(36) NOT NULL,
  kind ENUM('digital', 'print') NOT NULL DEFAULT 'digital',
  name VARCHAR(255) NOT NULL,
  template_key VARCHAR(255),
  shape_label VARCHAR(100),
  package_label VARCHAR(255) NOT NULL DEFAULT 'Paket Standar',
  price_amount DECIMAL(12,2),
  revision_limit INT NOT NULL DEFAULT 2,
  extra_revision_price DECIMAL(12,2),
  design_workdays INT,
  requires_photo BOOLEAN NOT NULL DEFAULT FALSE,
  requires_rsvp_contact BOOLEAN NOT NULL DEFAULT FALSE,
  min_qty INT,
  order_multiple INT,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  preview_note TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_invitation_designs_product (product_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Invitation publications (public links)
CREATE TABLE IF NOT EXISTS invitation_publications (
  id CHAR(36) PRIMARY KEY DEFAULT (UUID()),
  slug VARCHAR(255) NOT NULL UNIQUE,
  content JSON NOT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Insert default categories
INSERT IGNORE INTO categories (id, name, slug, description, is_active, sort_order) VALUES
(UUID(), 'Semua', 'all', 'Semua kategori', TRUE, 0),
(UUID(), 'Ebook', 'ebook', 'Buku digital dan panduan', TRUE, 1),
(UUID(), 'Undangan', 'undangan-desain', 'Undangan digital dan cetak', TRUE, 2),
(UUID(), 'Website', 'website', 'Pembuatan website dan landing page', TRUE, 3),
(UUID(), 'Aplikasi', 'aplikasi', 'Aplikasi desktop dan web', TRUE, 4),
(UUID(), 'Presentasi', 'presentasi-slide', 'Template dan desain presentasi', TRUE, 5),
(UUID(), 'AI Applications', 'ai-applications', 'Aplikasi berbasis AI', TRUE, 6),
(UUID(), 'AI Tools', 'prompt-ai-tools', 'Prompt dan tools AI', TRUE, 7),
(UUID(), 'AI Automation', 'ai-automation', 'Otomatisasi berbasis AI', TRUE, 8),
(UUID(), 'Business Support UMKM', 'umkm-support', 'Dukungan bisnis UMKM', TRUE, 9),
(UUID(), 'Dokumen', 'dokumen-legalitas', 'Dokumen dan legalitas', TRUE, 10),
(UUID(), 'Desain & Mockup', 'identitas-mockup', 'Desain identitas dan mockup', TRUE, 11),
(UUID(), 'Konten & Media', 'konten-medsos', 'Konten media sosial', TRUE, 12),
(UUID(), 'Analisis AI & Strategi', 'analisis-strategi', 'Analisis AI dan strategi bisnis', TRUE, 13),
(UUID(), 'Google Bisnis & Maps', 'google-bisnis-maps', 'Google Bisnis dan Maps', TRUE, 14),
(UUID(), 'DigitalBox Apps', 'aplikasi', 'Aplikasi DigitalBox', TRUE, 15);

-- Insert demo products
INSERT INTO products (id, name, slug, short_description, description, product_type, target_industries, featured, status, category_id, published_at) VALUES
(UUID(), 'Panduan Digital Marketing UMKM', 'panduan-digital-marketing-umkm', 'Panduan praktis membangun promosi digital untuk bisnis kecil.', 'Ebook lengkap 80+ halaman tentang strategi digital marketing.', 'digital', JSON_ARRAY('UMKM', 'Startup', 'Freelancer'), TRUE, 'published',
  (SELECT id FROM categories WHERE slug = 'ebook' LIMIT 1), NOW()),
(UUID(), 'Template Keuangan Usaha Lengkap', 'template-keuangan-usaha-lengkap', 'Template siap pakai untuk pencatatan keuangan.', 'Kumpulan template keuangan berbasis Google Sheets & Excel.', 'digital', JSON_ARRAY('UMKM', 'Freelancer'), TRUE, 'published',
  (SELECT id FROM categories WHERE slug = 'ebook' LIMIT 1), NOW()),
(UUID(), 'Desain Undangan Digital Pernikahan', 'desain-undangan-digital-pernikahan', 'Desain undangan digital elegan dengan RSVP online.', 'Desain undangan pernikahan digital custom.', 'digital', JSON_ARRAY('Calon Pengantin', 'Wedding Planner'), TRUE, 'published',
  (SELECT id FROM categories WHERE slug = 'undangan-desain' LIMIT 1), NOW()),
(UUID(), 'Landing Page UMKM Responsif', 'landing-page-umkm-responsif', 'Halaman promosi satu halaman responsif.', 'Landing page modern 1 halaman.', 'digital', JSON_ARRAY('UMKM', 'Profesional'), TRUE, 'published',
  (SELECT id FROM categories WHERE slug = 'website' LIMIT 1), NOW()),
(UUID(), 'Template Pitch Deck Investor', 'template-pitch-deck-investor', 'Template slide profesional 20+ halaman.', 'Template PowerPoint/Google Slides untuk fundraising.', 'digital', JSON_ARRAY('Founder', 'Startup'), TRUE, 'published',
  (SELECT id FROM categories WHERE slug = 'presentasi-slide' LIMIT 1), NOW());

-- Insert product plans
INSERT INTO product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
SELECT id, 'Paket Standar', 'one_time', 79000, 'IDR', JSON_ARRAY('PDF 80+ halaman', 'Template content calendar'), TRUE FROM products WHERE slug = 'panduan-digital-marketing-umkm'
UNION ALL
SELECT id, 'Paket Standar', 'one_time', 49000, 'IDR', JSON_ARRAY('Google Sheets', 'Excel offline'), TRUE FROM products WHERE slug = 'template-keuangan-usaha-lengkap'
UNION ALL
SELECT id, 'Paket Standar', 'one_time', 150000, 'IDR', JSON_ARRAY('File HTML', 'Hosting 1 tahun', 'RSVP online'), TRUE FROM products WHERE slug = 'desain-undangan-digital-pernikahan'
UNION ALL
SELECT id, 'Paket Standar', 'one_time', 1500000, 'IDR', JSON_ARRAY('Website live', 'Kode sumber', 'CMS sederhana'), TRUE FROM products WHERE slug = 'landing-page-umkm-responsif'
UNION ALL
SELECT id, 'Paket Standar', 'one_time', 199000, 'IDR', JSON_ARRAY('PowerPoint', 'Google Slides', 'Canva'), TRUE FROM products WHERE slug = 'template-pitch-deck-investor';

