-- 0020: status pipeline penjualan terpisah untuk order katalog.
-- Pipeline (baru/dihubungi/terkualifikasi/penawaran/menang/gagal) mengatur
-- tindak lanjut penjualan dan TIDAK menggantikan status order/pembayaran/
-- pengerjaan/produksi/pengiriman/fulfillment D-28. Inquiry sudah memakai
-- status yang sama pada kolom `inquiries.status` — tidak diubah di sini.
-- Aditif: kolom baru dengan default 'new' untuk order yang sudah ada.

alter table public.orders
  add column if not exists pipeline_status text not null default 'new'
    check (pipeline_status in (
      'new', 'contacted', 'qualified', 'proposal_sent', 'won', 'lost'
    ));

create index if not exists orders_pipeline_idx
  on public.orders (pipeline_status, created_at desc);
