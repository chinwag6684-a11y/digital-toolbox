-- 0019: email pelanggan undangan bersifat opsional (0017 menetapkan
-- NOT NULL untuk order Ebook). Tanpa email, RPC create_invitation_order
-- (0018) akan gagal karena insert NULL melanggar NOT NULL/check lama.
-- Perbaikan forward-fix aditif: kolom boleh NULL, check hanya berlaku
-- bila terisi. WhatsApp tetap kontak wajib (D-24/D-25).

alter table public.orders
  alter column customer_email drop not null;

alter table public.orders drop constraint if exists orders_customer_email_check;
alter table public.orders
  add constraint orders_customer_email_check
  check (customer_email is null or char_length(customer_email) between 3 and 254);
