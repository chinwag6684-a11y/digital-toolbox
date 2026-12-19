-- 0024: seed 12 categories + 1-2 example products each (MVP catalog per D-31, D-20)
-- References: docs/LAYANAN DIGITALBOX/*.MD, frontend CATEGORIES, migration 0009 product taxonomy
-- Categories use OrderKind slugs from src/lib/orders/generic.ts

-- 1. Ebook
insert into public.categories (name, slug, description, sort_order) values
('Ebook', 'ebook', 'Ebook digital siap unduh: panduan, template, materi pembelajaran', 1)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'ebook')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Panduan Digital Marketing UMKM', 'panduan-digital-marketing-umkm',
  'Panduan praktis membangun promosi digital untuk bisnis kecil.',
  'Ebook lengkap 80+ halaman yang membahas strategi digital marketing dari nol untuk UMKM. Mencakup media sosial, Google Maps, email marketing, iklan berbayar, dan pengukuran performa. Dilengkapi template siap pakai dan checklist mingguan.',
  'digital', 'published', now(), ARRAY['umkm','startup','freelancer'], true,
  'fixed', 'auto-digital', 'EBOOK-DM-001', 'Instan'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'ebook')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 79000, 'IDR', '["File PDF ebook (80+ halaman)", "Template content calendar (Excel/Google Sheets)", "Checklist mingguan digital marketing", "Daftar tools gratis & berbayar"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'panduan-digital-marketing-umkm'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'ebook')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Panduan Praktis AI untuk UMKM', 'panduan-praktis-ai-umkm',
  'Cara memakai AI untuk promosi, administrasi, dan konten usaha kecil.',
  'Ebook 60+ halaman dengan 30 contoh prompt siap pakai, checklist penggunaan AI yang aman, dan template rencana konten mingguan.',
  'digital', 'published', now(), ARRAY['umkm','admin'], false,
  'fixed', 'auto-digital', 'EBOOK-AI-002', 'Instan'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'ebook')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 59000, 'IDR', '["Ebook PDF 60+ halaman", "30 contoh prompt siap pakai", "Checklist penggunaan AI yang aman", "Template rencana konten mingguan"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'panduan-praktis-ai-umkm'
on conflict do nothing;

-- 2. Undangan Digital
insert into public.categories (name, slug, description, sort_order) values
('Undangan Digital', 'invitation-digital', 'Undangan digital interaktif untuk pernikahan, acara, ulang tahun', 2)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'invitation-digital')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Undangan Pernikahan Digital Premium', 'undangan-pernikahan-digital-premium',
  'Undangan digital interaktif dengan RSVP, galeri, peta, dan musik.',
  'Desain custom 1-2 halaman, animasi halus, fitur RSFP terintegrasi Google Form, galeri foto, peta lokasi, countdown timer, musik latar. Termasuk 2x revisi desain. Format HTML + link publik.',
  'service', 'published', now(), ARRAY['pernikahan','event'], true,
  'package', 'manual-digital', 'UND-DIG-001', '3-5 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'invitation-digital')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Paket Standar', 'one_time', 350000, 'IDR', '["Desain custom 1-2 halaman", "Animasi & transisi halus", "RSVP terintegrasi Google Form", "Galeri foto & peta lokasi", "Countdown timer & musik", "2x revisi desain", "Link publik permanen"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'undangan-pernikahan-digital-premium'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'invitation-digital')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Undangan Acara & Ulang Tahun Digital', 'undangan-acara-ulang-tahun-digital',
  'Undangan digital untuk ulang tahun, wisuda, reunion, dan acara spesial.',
  'Desain tema custom, fitur RSVP, galeri, musik, countdown. Cocok untuk ulang tahun anak, dewasa, wisuda, arisan, reunion. Termasuk 1x revisi.',
  'service', 'published', now(), ARRAY['ulang_tahun','acara','wisuda','reunion'], false,
  'package', 'manual-digital', 'UND-DIG-002', '2-4 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'invitation-digital')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Paket Standar', 'one_time', 250000, 'IDR', '["Desain tema custom", "Fitur RSVP", "Galeri & musik", "Countdown timer", "1x revisi desain", "Link publik permanen"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'undangan-acara-ulang-tahun-digital'
on conflict do nothing;

-- 3. Undangan Cetak
insert into public.categories (name, slug, description, sort_order) values
('Undangan Cetak', 'invitation-print', 'Undangan cetak fisik premium: pernikahan, acara, korporat', 3)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'invitation-print')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Undangan Pernikahan Cetak Premium', 'undangan-pernikahan-cetak-premium',
  'Undangan cetak fisik premium dengan finishing khusus (foil, emboss, spot UV).',
  'Desain custom, cetak offset/digital premium, pilihan kertas art paper 260-310gsm / matte / textured. Finishing: hot stamping foil emas/perak, emboss, spot UV, die-cut. Termasuk amplop matching. Minimal order 100 pcs. Termasuk 2x revisi desain.',
  'physical', 'published', now(), ARRAY['pernikahan','event'], true,
  'quantity', 'shipping', 'UND-PRT-001', '7-10 hari kerja + pengiriman'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'invitation-print')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, '100 pcs (Minimal)', 'one_time', 1500000, 'IDR', '["Desain custom", "Cetak offset premium", "Pilihan kertas premium", "Finishing foil/emboss/spot UV", "Amplop matching", "2x revisi desain", "Pengiriman ke 1 alamat"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'undangan-pernikahan-cetak-premium'
on conflict do nothing;

-- 4. Website
insert into public.categories (name, slug, description, sort_order) values
('Website', 'website', 'Website company profile, landing page, e-commerce, portal', 4)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'website')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Company Profile Website', 'company-profile-website',
  'Website company profile profesional untuk brand awareness & kredibilitas.',
  '5-8 halaman: Home, Tentang Kami, Layanan/Produk, Portfolio/Proyek, Tim, Kontak. CMS WordPress/Headless, responsive, SEO-ready, formulir kontak, Google Maps, WhatsApp button. Termasuk 3x revisi desain. Hosting & domain 1 tahun.',
  'service', 'published', now(), ARRAY['umkm','corporate','startup'], true,
  'package', 'manual-digital', 'WEB-CP-001', '5-7 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'website')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Paket Standar', 'one_time', 4500000, 'IDR', '["5-8 halaman custom", "CMS WordPress/Headless", "Responsive & SEO-ready", "Formulir kontak & WhatsApp", "Google Maps integration", "3x revisi desain", "Hosting & domain 1 tahun"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'company-profile-website'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'website')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Landing Page Konversi Tinggi', 'landing-page-konversi-tinggi',
  'Landing page single-page fokus konversi: lead gen, penjualan, event.',
  'Desain persuasif: hero, benefit, testimonial, FAQ, CTA sticky, formulir lead, integrasi WhatsApp/email marketing. A/B ready, analytics, fast loading. Termasuk 2x revisi.',
  'service', 'published', now(), ARRAY['marketing','startup','kampanye'], false,
  'package', 'manual-digital', 'WEB-LP-002', '3-5 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'website')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Paket Standar', 'one_time', 2500000, 'IDR', '["Single-page persuasif", "Hero + benefit + testimonial + FAQ", "CTA sticky & formulir lead", "Integrasi WhatsApp/email marketing", "A/B test ready", "Analytics & fast loading", "2x revisi desain"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'landing-page-konversi-tinggi'
on conflict do nothing;

-- 5. Aplikasi DigitalBox
insert into public.categories (name, slug, description, sort_order) values
('DigitalBox Apps', 'aplikasi', 'Aplikasi mobile & web custom: PWA, React Native, internal tools', 5)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'aplikasi')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Aplikasi Internal Tools / Admin Panel', 'aplikasi-internal-tools-admin-panel',
  'Aplikasi web custom untuk operasional internal: CRM, inventory, HR, keuangan.',
  'Full-stack custom: React/Next.js + Supabase/Firebase/Node. Auth multi-role, CRUD modular, dashboard analytics, export PDF/Excel, notifikasi real-time. Deployment Vercel/Cloud. Termasuk 3x revisi fitur. Dokumentasi API & user guide.',
  'service', 'published', now(), ARRAY['umkm','enterprise','startup'], true,
  'custom-project', 'manual-digital', 'APP-INT-001', 'Minta penawaran (2-8 minggu)'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'aplikasi')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Custom Project', 'custom_quote', null, 'IDR', '["Full-stack custom (React/Next + Backend)", "Auth multi-role & RBAC", "CRUD modular & dashboard analytics", "Export PDF/Excel", "Notifikasi real-time", "Deployment cloud", "3x revisi fitur", "Dokumentasi API & user guide"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'aplikasi-internal-tools-admin-panel'
on conflict do nothing;

-- 6. AI Applications
insert into public.categories (name, slug, description, sort_order) values
('AI Applications', 'ai-applications', 'Aplikasi bertenaga AI: chatbot, RAG, otomatisasi cerdas', 6)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'ai-applications')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Chatbot AI Customer Support', 'chatbot-ai-customer-support',
  'Chatbot AI untuk customer support 24/7 dengan knowledge base custom.',
  'RAG (Retrieval-Augmented Generation) pada dokumen FAQ, produk, SOP. Integrasi WhatsApp Business API / Web Widget / Telegram. Multi-bahasa, fallback ke human agent, analytics percakapan. Termasuk 2x revisi flow & knowledge base.',
  'service', 'published', now(), ARRAY['ecommerce','saas','service'], true,
  'custom-project', 'manual-digital', 'AI-CS-001', 'Minta penawaran (3-6 minggu)'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'ai-applications')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Custom Project', 'custom_quote', null, 'IDR', '["RAG pada knowledge base custom", "Integrasi WhatsApp/Web/Telegram", "Multi-bahasa (ID/EN)", "Fallback ke human agent", "Analytics percakapan", "2x revisi flow & KB"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'chatbot-ai-customer-support'
on conflict do nothing;

-- 7. Prompt & AI Tools
insert into public.categories (name, slug, description, sort_order) values
('Prompt & AI Tools', 'prompt-ai-tools', 'Kumpulan prompt engineering, tool AI, dan template otomatisasi', 7)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'prompt-ai-tools')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Prompt Pack: Marketing & Konten UMKM', 'prompt-pack-marketing-konten-umkm',
  '100+ prompt siap pakai untuk copywriting, media sosial, email, iklan, SEO.',
  'Kategori: copywriting framework (AIDA, PAS), caption IG/TikTok/LinkedIn, email marketing sequence, ad copy Facebook/Google, blog SEO, script video Reels/TikTok. Format Notion + PDF. Update gratis 6 bulan.',
  'digital', 'published', now(), ARRAY['umkm','marketer','content_creator'], true,
  'fixed', 'auto-digital', 'PRM-MKT-001', 'Instan'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'prompt-ai-tools')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 99000, 'IDR', '["100+ prompt terkurasi", "Kategori: copy, sosmed, email, ads, SEO, video", "Framework AIDA, PAS, BAB, dll", "Format Notion + PDF", "Update gratis 6 bulan"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'prompt-pack-marketing-konten-umkm'
on conflict do nothing;

-- 8. Konten Media Sosial
insert into public.categories (name, slug, description, sort_order) values
('Konten Media Sosial', 'konten-medsos', 'Desain & manajemen konten Instagram, TikTok, LinkedIn, Facebook', 8)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'konten-medsos')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Paket Konten Bulanan Instagram (12 Post)', 'paket-konten-bulanan-instagram-12-post',
  '12 desain post Instagram + 4 Reels cover + caption + hashtag strategy.',
  'Desain custom brand guideline, 12 feed post (carousel/single), 4 Reels cover, caption SEO-friendly, riset hashtag 30/item, jadwal posting optimal. Format: PSD/Figma + JPG/PNG + caption doc. Termasuk 2x revisi per batch.',
  'service', 'published', now(), ARRAY['umkm','brand','influencer'], true,
  'package', 'manual-digital', 'KMS-IG-001', '3-5 hari kerja per batch'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'konten-medsos')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Bulanan (12 Post + 4 Reels)', 'one_time', 1500000, 'IDR', '["12 desain feed post custom", "4 Reels cover design", "Caption SEO-friendly", "Riset hashtag 30/item", "Jadwal posting optimal", "Format PSD/Figma + JPG/PNG", "2x revisi per batch"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'paket-konten-bulanan-instagram-12-post'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'konten-medsos')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Content Strategy & Kalender 3 Bulan', 'content-strategy-kalender-3-bulan',
  'Strategi konten komprehensif 3 bulan: pilar konten, kalender, KPI, template.',
  'Audit akun, riset kompetitor & audience, 4 pilar konten, kalender editorial 90 hari, template caption & visual, KPI & tracking sheet, 1x review bulanan. Cocok untuk tim internal yang mau jalan sendiri.',
  'service', 'published', now(), ARRAY['umkm','marketing_team','brand'], false,
  'package', 'manual-digital', 'KMS-STR-002', '5-7 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'konten-medsos')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 2000000, 'IDR', '["Audit akun & riset kompetitor", "4 pilar konten", "Kalender editorial 90 hari", "Template caption & visual", "KPI & tracking sheet", "1x review bulanan (3 bulan)"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'content-strategy-kalender-3-bulan'
on conflict do nothing;

-- 9. Presentasi & Slide
insert into public.categories (name, slug, description, sort_order) values
('Presentasi & Slide', 'presentasi-slide', 'Desain presentasi profesional: pitch deck, proposal, laporan, keynote', 9)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'presentasi-slide')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Pitch Deck Investor / Proposal Bisnis', 'pitch-deck-investor-proposal-bisnis',
  'Desain pitch deck investor-ready: problem, solution, market, traction, business model, team, ask.',
  '15-20 slide custom, storytelling visual, data visualization (chart/infografis), brand consistent, speaker notes. Format: PowerPoint (editable) + PDF + Figma source. Termasuk 3x revisi.',
  'service', 'published', now(), ARRAY['startup','founder','fundraising'], true,
  'package', 'manual-digital', 'PRES-PD-001', '3-5 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'presentasi-slide')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar (15-20 Slide)', 'one_time', 1200000, 'IDR', '["15-20 slide custom design", "Storytelling visual & data viz", "Brand consistent", "Speaker notes", "Format PPTX + PDF + Figma", "3x revisi"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'pitch-deck-investor-proposal-bisnis'
on conflict do nothing;

-- 10. Dokumen & Legalitas
insert into public.categories (name, slug, description, sort_order) values
('Dokumen & Legalitas', 'dokumen-legalitas', 'Template dokumen hukum, legalitas usaha, kontrak, perjanjian', 10)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'dokumen-legalitas')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Paket Legalitas UMKM (Akta, SIUP, NPWP, SKDP)', 'paket-legalitas-umkm-akta-siup-npwp-skdp',
  'Bantuan pengurusan legalitas lengkap: akta pendirian, NPWP, NIB, SIUP, SKDP, Sertifikat Halal (opsional).',
  'Konsultasi hukum, penyusunan akta notaris, pengurusan NPWP/NIB/SIUP/SKDP via OSS, bantuan sertifikat halal. Timeline tergantung proses Kemenkumham/OSS. Harga tidak biaya notaris & biaya negara.',
  'service', 'published', now(), ARRAY['umkm','startup','pendirian_usaha'], true,
  'package', 'hybrid', 'DOC-LEG-001', '14-30 hari kerja (tergantung OSS/Kemenkumham)'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'dokumen-legalitas')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Paket Lengkap', 'one_time', 3500000, 'IDR', '["Konsultasi hukum awal", "Penyusunan akta pendirian (notaris)", "Pengurusan NPWP, NIB, SIUP, SKDP via OSS", "Bantuan sertifikat Halal (opsional)", "Panduan compliance bulanan"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'paket-legalitas-umkm-akta-siup-npwp-skdp'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'dokumen-legalitas')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Template Kontrak & Perjanjian Bisnis (10 Jenis)', 'template-kontrak-perjanjian-bisnis-10-jenis',
  'Kumpulan 10 template kontrak siap pakai: Jasa, Freelance, Mitra, NDA, MOU, Distribusi, Lisensi, Franchise, Pegawai, Sewa.',
  'Template dokumen Word (.docx) lengkap dengan klausul standar Indonesia, catatan merah untuk customisasi, panduan pengisian. Disusun oleh hukum praktisi. Update gratis 1 tahun untuk perubahan regulasi.',
  'digital', 'published', now(), ARRAY['umkm','freelancer','legal','hr'], false,
  'fixed', 'auto-digital', 'DOC-CON-002', 'Instan'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'dokumen-legalitas')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar (10 Template)', 'one_time', 299000, 'IDR', '["10 template kontrak (Jasa, Freelance, Mitra, NDA, MOU, Distribusi, Lisensi, Franchise, Pegawai, Sewa)", "Format .docx editable", "Klausul standar Hukum Indonesia", "Catatan merah untuk customisasi", "Panduan pengisian", "Update gratis 1 tahun"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'template-kontrak-perjanjian-bisnis-10-jenis'
on conflict do nothing;

-- 11. Identitas & Mockup
insert into public.categories (name, slug, description, sort_order) values
('Identitas & Mockup', 'identitas-mockup', 'Brand identity, logo, brand guideline, mockup produk & kemasan', 11)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'identitas-mockup')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Brand Identity Package (Logo + Guideline)', 'brand-identity-package-logo-guideline',
  'Paket identitas visual lengkap: logo primer/sekunder, warna, tipografi, guideline, mockup.',
  'Logo primer + varian (horizontal, vertikal, ikon), palette warna (primary/secondary/neutral), tipografi (heading/body), brand guideline 15-20 halaman (logo usage, color, typo, imagery, do/don''t), 10+ mockup (kartu nama, amplop, kaos, totebag, kemasan, digital). Format: AI, SVG, PNG, PDF, Figma. Termasuk 3x revisi logo, 2x revisi guideline.',
  'service', 'published', now(), ARRAY['startup','umkm','rebranding'], true,
  'package', 'manual-digital', 'IDN-BR-001', '5-7 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'identitas-mockup')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 2500000, 'IDR', '["Logo primer + varian (horizontal, vertikal, ikon)", "Palette warna lengkap", "Sistem tipografi", "Brand guideline 15-20 halaman", "10+ mockup realistis", "Format AI, SVG, PNG, PDF, Figma", "3x revisi logo, 2x revisi guideline"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'brand-identity-package-logo-guideline'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'identitas-mockup')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Mockup Produk & Kemasan 3D Realistis', 'mockup-produk-kemasan-3d-realistis',
  'Mockup 3D fotorealistis untuk kemasan makanan, kosmetik, botol, box, label.',
  '5-10 angle mockup per produk, lighting & material realistis (kertas, plastik, kaca, logam, karton). Cocok untuk presentasi investor, e-commerce, proposal distributor. Format: PSD layered + PNG transparent + GLB/USDZ (AR ready). Termasuk 2x revisi.',
  'service', 'published', now(), ARRAY['fnb','kosmetik','fmcg','packaging'], false,
  'package', 'manual-digital', 'IDN-MK-002', '3-5 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'identitas-mockup')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Per Produk (5-10 Angle)', 'one_time', 750000, 'IDR', '["5-10 angle mockup 3D", "Material & lighting fotorealistis", "Format PSD layered + PNG + GLB/USDZ", "AR ready (USDZ)", "2x revisi"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'mockup-produk-kemasan-3d-realistis'
on conflict do nothing;

-- 12. AI Automation
insert into public.categories (name, slug, description, sort_order) values
('AI Automation', 'ai-automation', 'Otomatisasi workflow dengan AI: n8n, Make, Zapier, custom pipeline', 12)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'ai-automation')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Otomatisasi Lead Gen & Follow-up (n8n/Make)', 'otomatisasi-lead-gen-followup-n8n-make',
  'Workflow otomatis: scraping lead -> enrichment -> email/WhatsApp sequence -> CRM.',
  'Setup n8n/Make self-hosted/cloud: trigger form/webhook, scraping (Apify/PhantomBuster), enrichment (Clearbit/Hunter), AI-personalized email sequence, WhatsApp follow-up via WABA, sync ke CRM (HubSpot/Pipedrive/Airtable). Dokumentasi workflow + video walkthrough. Termasuk 2x revisi flow.',
  'service', 'published', now(), ARRAY['b2b','sales','marketing','agency'], true,
  'custom-project', 'manual-digital', 'AIA-LG-001', 'Minta penawaran (2-4 minggu)'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'ai-automation')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Custom Project', 'custom_quote', null, 'IDR', '["Setup n8n/Make (self-hosted/cloud)", "Scraping lead otomatis", "Enrichment data (Clearbit/Hunter)", "AI-personalized email sequence", "WhatsApp follow-up via WABA", "Sync ke CRM (HubSpot/Pipedrive/Airtable)", "Dokumentasi + video walkthrough", "2x revisi flow"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'otomatisasi-lead-gen-followup-n8n-make'
on conflict do nothing;

-- 13. Analisis & Strategi
insert into public.categories (name, slug, description, sort_order) values
('Analisis & Strategi', 'analisis-strategi', 'Riset pasar, analisis kompetitor, strategi digital, roadmap bisnis', 13)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'analisis-strategi')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Riset Pasar & Analisis Kompetitor', 'riset-pasar-analisis-kompetitor',
  'Laporan riset pasar mendalam: ukuran pasar, tren, kompetitor, peluang, rekomendasi strategi.',
  'Desk research + wawancara stakeholder (opsional): analisis PESTLE, Porter 5 Forces, SWOT, mapping kompetitor 5-10 pemain (produk, harga, positioning, channel, strength/weakness), customer persona, jobs-to-be-done, rekomendasi positioning & GTM strategy. Format: PDF laporan 25-40 halaman + presentasi eksekutif 15 slide. Termasuk 1x revisi laporan.',
  'service', 'published', now(), ARRAY['startup','umkm','corporate','investor'], true,
  'package', 'manual-digital', 'ANS-RP-001', '7-10 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'analisis-strategi')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 3000000, 'IDR', '["Analisis PESTLE & Porter 5 Forces", "SWOT & mapping kompetitor 5-10 pemain", "Customer persona & JTBD", "Rekomendasi positioning & GTM", "Laporan PDF 25-40 halaman", "Presentasi eksekutif 15 slide", "1x revisi laporan"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'riset-pasar-analisis-kompetitor'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'analisis-strategi')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Digital Marketing Audit & Roadmap 6 Bulan', 'digital-marketing-audit-roadmap-6-bulan',
  'Audit komprehensif aset digital + roadmap eksekusi 6 bulan dengan KPI & budget.',
  'Audit: website (SEO, UX, speed), social media (IG, LI, FB, TT), paid ads, email, analytics, CRM. Gap analysis vs kompetitor. Roadmap 6 bulan: prioritas, initiative, timeline, owner, KPI, estimasi budget. Format: Notion workspace + PDF summary + spreadsheet budget. Termasuk 1x review bulanan (6 bulan).',
  'service', 'published', now(), ARRAY['umkm','marketing_team','founder'], false,
  'package', 'manual-digital', 'ANS-DM-002', '5-7 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'analisis-strategi')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 2500000, 'IDR', '["Audit website, sosmed, ads, email, analytics, CRM", "Gap analysis vs kompetitor", "Roadmap 6 bulan (prioritas, initiative, timeline, owner, KPI, budget)", "Format Notion + PDF + Spreadsheet", "1x review bulanan (6 bulan)"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'digital-marketing-audit-roadmap-6-bulan'
on conflict do nothing;

-- 14. Google Bisnis & Maps
insert into public.categories (name, slug, description, sort_order) values
('Google Bisnis & Maps', 'google-bisnis-maps', 'Optimasi Google Business Profile, SEO lokal, review management', 14)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'google-bisnis-maps')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Optimasi Google Business Profile Lengkap', 'optimasi-google-business-profile-lengkap',
  'Setup & optimasi GBP: verifikasi, NAP, kategori, foto, review, posting, Q&A, insight.',
  'Klaim & verifikasi profil, optimasi NAP (Name, Address, Phone), pemilihan kategori primer/sekunder, upload 20+ foto berkualitas, template balasan review (positif/negatif), 12 posting GBP (event/promo/produk), seeding 10 Q&A, setup UTM tracking, laporan insight bulanan 3 bulan. Termasuk 1x revisi setup.',
  'service', 'published', now(), ARRAY['umkm','toko','restoran','klinik','bengkel'], true,
  'package', 'manual-digital', 'GBM-GBP-001', '3-5 hari kerja (verifikasi tergantung Google)'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'google-bisnis-maps')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar (3 Bulan)', 'one_time', 1200000, 'IDR', '["Klaim & verifikasi profil", "Optimasi NAP & kategori", "Upload 20+ foto berkualitas", "Template balasan review", "12 posting GBP (event/promo/produk)", "Seeding 10 Q&A", "UTM tracking & insight bulanan 3 bln", "1x revisi setup"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'optimasi-google-business-profile-lengkap'
on conflict do nothing;

-- 15. UMKM & Business Support
insert into public.categories (name, slug, description, sort_order) values
('UMKM & Business Support', 'umkm-support', 'Pendampingan bisnis, financial modeling, SOP, skala up UMKM', 15)
on conflict (slug) do update set name = excluded.name, description = excluded.description, is_active = true;

with cat as (select id from public.categories where slug = 'umkm-support')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Financial Modeling & Proyeksi Keuangan 3 Tahun', 'financial-modeling-proyeksi-keuangan-3-tahun',
  'Model keuangan Excel dinamis: P&L, Cash Flow, Balance Sheet, unit economics, breakeven, valuation.',
  'Asumsi driver bisnis (harga, volume, churn, CAC, LTV), proyeksi 36 bulan P&L/CF/BS, scenario base/bull/bear, unit economics (CAC, LTV, payback, margin), breakeven analysis, DCF valuation sederhana, sensitivity analysis. Format: Excel model unlocked + PDF summary 10 halaman + 1 jam walkthrough Zoom. Termasuk 1x revisi asumsi.',
  'service', 'published', now(), ARRAY['startup','umkm','fundraising','founder'], true,
  'package', 'manual-digital', 'BIZ-FM-001', '5-7 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'umkm-support')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar', 'one_time', 2000000, 'IDR', '["Asumsi driver bisnis custom", "Proyeksi 36 bln P&L/CF/BS", "3 scenario (base/bull/bear)", "Unit economics (CAC, LTV, payback, margin)", "Breakeven & DCF valuation", "Sensitivity analysis", "Excel unlocked + PDF summary + 1 jam walkthrough", "1x revisi asumsi"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'financial-modeling-proyeksi-keuangan-3-tahun'
on conflict do nothing;

with cat as (select id from public.categories where slug = 'umkm-support')
insert into public.products (id, category_id, name, slug, short_description, description, product_type, status, published_at, target_industries, featured, sales_model, fulfillment_type, sku, processing_time_text)
select gen_random_uuid(), cat.id, 'Pembuatan SOP Operasional UMKM (10-15 Proses)', 'pembuatan-sop-operasional-umkm-10-15-proses',
  'Dokumentasi SOP lengkap: produksi, penjualan, gudang, keuangan, HR, CS, marketing.',
  'Wawancara stakeholder & observasi (remote/onsite), mapping 10-15 proses inti, flowchart + prosedur step-by-step + RACI + formulir/checklist, review dengan tim, finalisasi. Format: Notion workspace + PDF per SOP + template formulir Excel/Google Form. Termasuk 1x revisi mayor, 2x revisi minor.',
  'service', 'published', now(), ARRAY['umkm','operations','scaling'], false,
  'package', 'manual-digital', 'BIZ-SOP-002', '10-14 hari kerja'
from cat
on conflict (slug) do nothing;

with cat as (select id from public.categories where slug = 'umkm-support')
insert into public.product_plans (product_id, name, billing_type, price_amount, currency_code, features, is_active)
select p.id, 'Standar (10-15 Proses)', 'one_time', 3500000, 'IDR', '["Wawancara & observasi proses", "Mapping 10-15 proses inti", "Flowchart + prosedur + RACI + checklist", "Review dengan tim", "Format Notion + PDF + template formulir", "1x revisi mayor, 2x revisi minor"]'::jsonb, true
from public.products p join cat on p.category_id = cat.id where p.slug = 'pembuatan-sop-operasional-umkm-10-15-proses'
on conflict do nothing;

