-- 0017: alur order Ebook (Alur A katalog, D-25) — pembayaran manual penuh (D-27),
-- status terpisah order/pembayaran/fulfillment (D-28), snapshot order, bukti privat,
-- outbox notifikasi event-driven (D-30), akses tamu token-hash (D-24).
-- Aditif: tidak mengubah migration lama. Penulisan publik hanya melalui Edge
-- Function service-role / RPC security-definer di file ini; RLS membatasi anon
-- (tanpa policy tulis) dan admin (is_admin saja, D-08).

-- ---------------------------------------------------------------------------
-- Instruksi pembayaran manual (data konfigurasi admin/pemilik)
-- ---------------------------------------------------------------------------

create table if not exists public.payment_instructions (
  method text primary key check (method in ('dana', 'ovo', 'qris')),
  account_label text not null default '' check (char_length(account_label) <= 120),
  account_detail text not null default '' check (char_length(account_detail) <= 300),
  instructions text not null default '' check (char_length(instructions) <= 1000),
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_payment_instructions_updated_at
  before update on public.payment_instructions
  for each row execute function public.set_updated_at();

alter table public.payment_instructions enable row level security;

-- Instruksi aktif memang ditampilkan ke pelanggan; sisanya admin saja.
create policy payment_instructions_public_read on public.payment_instructions
  for select to anon, authenticated using (is_active or public.is_admin());
create policy payment_instructions_admin_write on public.payment_instructions
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Orders (snapshot produk + instruksi saat dibuat; nominal server)
-- ---------------------------------------------------------------------------

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique
    check (order_code ~ '^ORD-[0-9]{8}-[A-Z0-9]{6}$'),
  product_id uuid not null references public.products (id) on delete restrict,
  product_snapshot jsonb not null check (jsonb_typeof(product_snapshot) = 'object'),
  customer_name text not null check (char_length(customer_name) between 1 and 100),
  customer_email text not null check (char_length(customer_email) between 3 and 254),
  customer_whatsapp text not null check (char_length(customer_whatsapp) between 7 and 30),
  payment_method text not null check (payment_method in ('dana', 'ovo', 'qris')),
  instruction_snapshot jsonb not null check (jsonb_typeof(instruction_snapshot) = 'object'),
  total_amount numeric(14, 2) not null check (total_amount >= 0),
  currency text not null default 'IDR' check (char_length(currency) = 3),
  status text not null default 'pending'
    check (status in ('pending', 'review', 'paid', 'completed', 'cancelled')),
  payment_status text not null default 'unpaid'
    check (payment_status in ('unpaid', 'proof_submitted', 'verified', 'rejected')),
  fulfillment_status text not null default 'pending'
    check (fulfillment_status in ('pending', 'processing', 'sent', 'failed')),
  access_token_hash text not null check (char_length(access_token_hash) >= 32),
  last_review_note text check (last_review_note is null or char_length(last_review_note) <= 500),
  delivery_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_status_idx on public.orders (status, payment_status, created_at desc);
create index if not exists orders_product_idx on public.orders (product_id, created_at desc);
create index if not exists orders_customer_email_idx on public.orders (customer_email);

create trigger set_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

alter table public.orders enable row level security;

create policy orders_admin_all on public.orders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

comment on column public.orders.access_token_hash is
  'SHA-256 hex token akses tamu (D-24). Plaintext hanya dikembalikan RPC pembuatan order satu kali.';

-- ---------------------------------------------------------------------------
-- Bukti pembayaran (berkas privat di bucket payment-proofs)
-- ---------------------------------------------------------------------------

create table if not exists public.payment_proofs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 5242880),
  status text not null default 'submitted' check (status in ('submitted', 'approved', 'rejected')),
  review_note text check (review_note is null or char_length(review_note) <= 500),
  reviewed_by uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Maksimal satu bukti yang menunggu verifikasi per order.
create unique index if not exists payment_proofs_one_submitted_idx
  on public.payment_proofs (order_id) where status = 'submitted';
create index if not exists payment_proofs_order_idx on public.payment_proofs (order_id, created_at desc);

alter table public.payment_proofs enable row level security;

create policy payment_proofs_admin_all on public.payment_proofs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- File ebook (bucket privat ebook-files; tautan unduh bertanda waktu)
-- ---------------------------------------------------------------------------

create table if not exists public.ebook_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  file_name text not null check (char_length(file_name) between 1 and 255),
  storage_path text not null unique check (char_length(storage_path) between 1 and 500),
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists ebook_files_product_idx on public.ebook_files (product_id, is_active);

alter table public.ebook_files enable row level security;

create policy ebook_files_admin_all on public.ebook_files
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Outbox notifikasi (D-30): status bisnis tidak berubah oleh kegagalan provider
-- ---------------------------------------------------------------------------

create table if not exists public.notification_outbox (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  channel text not null check (channel in ('email', 'whatsapp')),
  recipient text not null check (char_length(recipient) between 3 and 254),
  template text not null check (template in (
    'order_created', 'proof_received', 'payment_rejected', 'delivery_link', 'delivery_resent')),
  payload jsonb not null default '{}'::jsonb check (jsonb_typeof(payload) = 'object'),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts int not null default 0 check (attempts >= 0),
  last_error text,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists notification_outbox_order_idx
  on public.notification_outbox (order_id, created_at);
create index if not exists notification_outbox_pending_idx
  on public.notification_outbox (status, created_at) where status <> 'sent';

create trigger set_notification_outbox_updated_at
  before update on public.notification_outbox
  for each row execute function public.set_updated_at();

alter table public.notification_outbox enable row level security;

create policy notification_outbox_admin_all on public.notification_outbox
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Audit perubahan order
-- ---------------------------------------------------------------------------

create table if not exists public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  change text not null check (char_length(change) between 1 and 120),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

alter table public.order_events enable row level security;

create policy order_events_admin_all on public.order_events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Bucket storage privat
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('payment-proofs', 'payment-proofs', false)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('ebook-files', 'ebook-files', false)
on conflict (id) do nothing;

drop policy if exists payment_proofs_storage_admin_all on storage.objects;
create policy payment_proofs_storage_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'payment-proofs' and public.is_admin())
  with check (bucket_id = 'payment-proofs' and public.is_admin());

drop policy if exists ebook_files_storage_admin_all on storage.objects;
create policy ebook_files_storage_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'ebook-files' and public.is_admin())
  with check (bucket_id = 'ebook-files' and public.is_admin());

-- ---------------------------------------------------------------------------
-- RPC pembuatan order: harga + snapshot server, token tamu sekali tampil
-- (service_role only — dipanggil Edge Function create-order)
-- ---------------------------------------------------------------------------

create or replace function public.create_ebook_order(
  p_product_id uuid,
  p_payment_method text,
  p_customer_name text,
  p_customer_email text,
  p_customer_whatsapp text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_category_slug text;
  v_price numeric;
  v_instruction public.payment_instructions%rowtype;
  v_token text;
  v_code text;
  v_order public.orders%rowtype;
  v_attempt int;
begin
  if p_payment_method not in ('dana', 'ovo', 'qris') then
    raise exception 'Metode pembayaran tidak dikenal.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_customer_name), '') = '' then
    raise exception 'Nama lengkap wajib diisi.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_customer_email), '') = '' then
    raise exception 'Alamat email wajib diisi.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_customer_whatsapp), '') = '' then
    raise exception 'Nomor WhatsApp wajib diisi.' using errcode = '22023';
  end if;

  select p.* into v_product
  from public.products p
  join public.categories c on c.id = p.category_id
  where p.id = p_product_id
    and p.status = 'published'
    and c.is_active
    and c.slug = 'ebook';

  select c.slug into v_category_slug
  from public.categories c
  join public.products p on p.category_id = c.id
  where p.id = p_product_id;

  if not found then
    raise exception 'Produk tidak ditemukan atau tidak lagi tersedia.' using errcode = 'P0002';
  end if;

  -- Harga server: rule pricing aktif (params.base_amount) bila ada,
  -- selain itu paket one_time aktif termurah. Nominal klien tidak diterima.
  select (params ->> 'base_amount')::numeric into v_price
  from public.pricing_rules
  where product_id = v_product.id and is_active
  order by version desc
  limit 1;

  if v_price is null then
    select min(price_amount) into v_price
    from public.product_plans
    where product_id = v_product.id and is_active and billing_type = 'one_time';
  end if;

  if v_price is null then
    raise exception 'Harga produk belum dapat ditentukan server.' using errcode = 'P0002';
  end if;

  select * into v_instruction
  from public.payment_instructions
  where method = p_payment_method and is_active;

  if not found then
    raise exception 'Instruksi pembayaran untuk metode ini belum dikonfigurasi.' using errcode = 'P0002';
  end if;

  v_token := encode(gen_random_bytes(24), 'hex');

  for v_attempt in 1..5 loop
    v_code := 'ORD-' || to_char(now(), 'YYYYMMDD') || '-'
      || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.orders (
        order_code, product_id, product_snapshot, customer_name, customer_email,
        customer_whatsapp, payment_method, instruction_snapshot, total_amount,
        access_token_hash
      ) values (
        v_code,
        v_product.id,
        jsonb_strip_nulls(jsonb_build_object(
          'productId', v_product.id,
          'name', v_product.name,
          'slug', v_product.slug,
          'fileFormat', v_product.ebook_details ->> 'fileFormat',
          'accessMethod', v_product.ebook_details ->> 'accessMethod',
          'downloadExpiryDays', case when (v_product.ebook_details ->> 'downloadExpiryDays') ~ '^[0-9]+$'
            then (v_product.ebook_details ->> 'downloadExpiryDays')::int end,
          'maxDownloads', case when (v_product.ebook_details ->> 'maxDownloads') ~ '^[0-9]+$'
            then (v_product.ebook_details ->> 'maxDownloads')::int end
        )),
        btrim(p_customer_name),
        lower(btrim(p_customer_email)),
        btrim(p_customer_whatsapp),
        p_payment_method,
        jsonb_build_object(
          'method', v_instruction.method,
          'accountLabel', v_instruction.account_label,
          'accountDetail', v_instruction.account_detail,
          'instructions', v_instruction.instructions
        ),
        v_price,
        encode(digest(v_token, 'sha256'), 'hex')
      )
      returning * into v_order;
      exit;
    exception when unique_violation then
      if v_attempt = 5 then raise; end if;
    end;
  end loop;

  insert into public.order_events (order_id, actor_id, change, note)
  values (v_order.id, null, 'order:created', null);

  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (v_order.id, 'email', v_order.customer_email, 'order_created',
    jsonb_build_object('orderCode', v_order.order_code));

  return jsonb_build_object('order', to_jsonb(v_order), 'access_token', v_token);
end;
$$;

revoke execute on function public.create_ebook_order(uuid, text, text, text, text) from public;
grant execute on function public.create_ebook_order(uuid, text, text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- RPC verifikasi admin: approve -> paid + antrean delivery_link (email+WA);
-- reject wajib catatan -> payment rejected + order kembali pending.
-- ---------------------------------------------------------------------------

create or replace function public.admin_review_payment_proof(
  p_proof_id uuid,
  p_decision text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_proof public.payment_proofs%rowtype;
  v_order public.orders%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat memverifikasi pembayaran.' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'reject') then
    raise exception 'Keputusan tidak dikenal.' using errcode = '22023';
  end if;

  select * into v_proof from public.payment_proofs where id = p_proof_id for update;
  if not found then
    raise exception 'Bukti tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_proof.status <> 'submitted' then
    raise exception 'Bukti ini sudah pernah ditinjau.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = v_proof.order_id for update;

  if p_decision = 'reject' then
    if v_note is null then
      raise exception 'Penolakan wajib disertai catatan untuk pelanggan.' using errcode = '22023';
    end if;
    update public.payment_proofs
      set status = 'rejected', review_note = v_note,
          reviewed_by = auth.uid(), reviewed_at = now()
      where id = v_proof.id;
    update public.orders
      set payment_status = 'rejected', status = 'pending', last_review_note = v_note
      where id = v_order.id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (v_order.id, auth.uid(), 'payment:proof_submitted->rejected', v_note);
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values
      (v_order.id, 'email', v_order.customer_email, 'payment_rejected',
        jsonb_build_object('orderCode', v_order.order_code, 'reviewNote', v_note)),
      (v_order.id, 'whatsapp', v_order.customer_whatsapp, 'payment_rejected',
        jsonb_build_object('orderCode', v_order.order_code, 'reviewNote', v_note));
  else
    update public.payment_proofs
      set status = 'approved', review_note = v_note,
          reviewed_by = auth.uid(), reviewed_at = now()
      where id = v_proof.id;
    update public.orders
      set payment_status = 'verified', status = 'paid',
          fulfillment_status = 'processing', last_review_note = null
      where id = v_order.id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (v_order.id, auth.uid(), 'payment:proof_submitted->verified', v_note);
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values
      (v_order.id, 'email', v_order.customer_email, 'delivery_link', '{}'::jsonb),
      (v_order.id, 'whatsapp', v_order.customer_whatsapp, 'delivery_link', '{}'::jsonb);
  end if;

  select * into v_order from public.orders where id = v_order.id;
  return to_jsonb(v_order);
end;
$$;

revoke execute on function public.admin_review_payment_proof(uuid, text, text) from public;
grant execute on function public.admin_review_payment_proof(uuid, text, text) to authenticated;

comment on table public.orders is
  'Order katalog Ebook (D-25/D-28): snapshot produk+instruksi beku, nominal server, status order/pembayaran/fulfillment terpisah.';
comment on table public.notification_outbox is
  'Antrean notifikasi event-driven (D-30). Diproses Edge Function deliver-order; status bisnis tidak bergantung pada keberhasilan provider.';
