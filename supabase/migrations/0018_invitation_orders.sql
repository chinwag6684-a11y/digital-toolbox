-- 0018: alur order Undangan & Desain (digital + desain+cetak).
-- Aditif terhadap 0017: memperluas orders (order_kind + dimensi status
-- pengerjaan/produksi/pengiriman + ongkir terpisah), menambah katalog
-- desain/opsi/tier/SLA vendor, detail jawaban form, antrean ongkir,
-- versi preview/proof, produksi vendor, pengiriman, dan publikasi
-- undangan digital. Pembayaran produk tetap lunas penuh (D-27); ongkir
-- adalah tagihan terpisah yang disetujui pelanggan sebelum produksi.

-- ---------------------------------------------------------------------------
-- Perluasan orders
-- ---------------------------------------------------------------------------

alter table public.orders
  add column if not exists order_kind text not null default 'ebook'
    check (order_kind in ('ebook', 'invitation_digital', 'invitation_print'));

alter table public.orders
  add column if not exists work_status text not null default 'waiting_payment'
    check (work_status in (
      'waiting_payment', 'designing', 'preview_review', 'revision',
      'revision_charge_pending', 'final_approved', 'in_production',
      'quality_check', 'handoff', 'done'));

alter table public.orders
  add column if not exists production_status text not null default 'none'
    check (production_status in ('none', 'queued', 'in_production', 'completed', 'issue'));

alter table public.orders
  add column if not exists shipping_status text not null default 'none'
    check (shipping_status in (
      'none', 'awaiting_quote', 'awaiting_customer_approval',
      'awaiting_shipping_payment', 'processing', 'shipped', 'delivered', 'on_hold'));

alter table public.orders
  add column if not exists shipping_payment_status text not null default 'not_applicable'
    check (shipping_payment_status in (
      'not_applicable', 'pending_quote', 'quoted', 'approved_by_customer',
      'proof_submitted', 'verified', 'rejected'));

alter table public.orders
  add column if not exists shipping_amount numeric(14, 2)
    check (shipping_amount is null or shipping_amount > 0);

-- Status order kini juga mengenal processing/shipping (label pelanggan),
-- tetap terpisah dari dimensi pembayaran/pengerjaan/pengiriman (D-28).
alter table public.orders drop constraint if exists orders_status_check;
alter table public.orders
  add constraint orders_status_check
  check (status in ('pending', 'review', 'paid', 'processing', 'shipping', 'completed', 'cancelled'));

create index if not exists orders_kind_idx on public.orders (order_kind, status, created_at desc);

-- Bukti pembayaran: bedakan bukti produk vs bukti ongkir.
alter table public.payment_proofs
  add column if not exists kind text not null default 'product'
    check (kind in ('product', 'shipping'));

alter table public.payment_proofs
  add column if not exists amount numeric(14, 2)
    check (amount is null or amount > 0);

-- Satu bukti submitted per (order, kind).
drop index if exists public.payment_proofs_one_submitted_idx;
create unique index if not exists payment_proofs_one_submitted_per_kind_idx
  on public.payment_proofs (order_id, kind) where status = 'submitted';

-- Template outbox tambahan untuk undangan.
alter table public.notification_outbox drop constraint if exists notification_outbox_template_check;
alter table public.notification_outbox
  add constraint notification_outbox_template_check
  check (template in (
    'order_created', 'proof_received', 'payment_rejected', 'delivery_link',
    'delivery_resent', 'shipping_quote', 'preview_sent', 'proof_sent',
    'invitation_link'));

-- ---------------------------------------------------------------------------
-- Katalog desain undangan (konfigurasi admin; tanpa data contoh produksi)
-- ---------------------------------------------------------------------------

create table if not exists public.invitation_designs (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  kind text not null check (kind in ('digital', 'print')),
  name text not null check (char_length(name) between 1 and 120),
  template_key text not null check (char_length(template_key) between 1 and 80),
  shape_label text check (shape_label is null or char_length(shape_label) <= 120),
  package_label text not null default '' check (char_length(package_label) <= 300),
  price_amount numeric(14, 2)
    check (price_amount is null or price_amount >= 0),
  revision_limit int not null default 0 check (revision_limit >= 0),
  extra_revision_price numeric(14, 2)
    check (extra_revision_price is null or extra_revision_price >= 0),
  design_workdays int check (design_workdays is null or design_workdays >= 0),
  requires_photo boolean not null default false,
  requires_rsvp_contact boolean not null default false,
  min_qty int check (min_qty is null or min_qty >= 1),
  order_multiple int check (order_multiple is null or order_multiple >= 1),
  is_published boolean not null default false,
  preview_note text check (preview_note is null or char_length(preview_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'digital' or price_amount is not null),
  check (kind <> 'print' or min_qty is not null)
);

create index if not exists invitation_designs_product_idx
  on public.invitation_designs (product_id, is_published);

create trigger set_invitation_designs_updated_at
  before update on public.invitation_designs
  for each row execute function public.set_updated_at();

alter table public.invitation_designs enable row level security;

create policy invitation_designs_public_read on public.invitation_designs
  for select to anon, authenticated
  using (is_published or public.is_admin());
create policy invitation_designs_admin_write on public.invitation_designs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.invitation_design_options (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.invitation_designs (id) on delete cascade,
  group_key text not null check (group_key in ('bahan', 'ukuran', 'finishing', 'bentuk')),
  label text not null check (char_length(label) between 1 and 120),
  price_delta_per_piece numeric(14, 2) not null default 0 check (price_delta_per_piece >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists invitation_design_options_design_idx
  on public.invitation_design_options (design_id, group_key);

alter table public.invitation_design_options enable row level security;

create policy invitation_design_options_public_read on public.invitation_design_options
  for select to anon, authenticated
  using (is_active or public.is_admin());
create policy invitation_design_options_admin_write on public.invitation_design_options
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.invitation_pricing_tiers (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.invitation_designs (id) on delete cascade,
  min_qty int not null check (min_qty >= 1),
  max_qty int check (max_qty is null or max_qty >= min_qty),
  price_per_piece numeric(14, 2) not null check (price_per_piece >= 0),
  created_at timestamptz not null default now()
);

create index if not exists invitation_pricing_tiers_design_idx
  on public.invitation_pricing_tiers (design_id, min_qty);

alter table public.invitation_pricing_tiers enable row level security;

create policy invitation_pricing_tiers_public_read on public.invitation_pricing_tiers
  for select to anon, authenticated using (true);
create policy invitation_pricing_tiers_admin_write on public.invitation_pricing_tiers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- SLA vendor per rentang kuantitas (D-23): tanggal hanya dijanjikan bila
-- baris ini lengkap, terverifikasi, dan masih berlaku.
create table if not exists public.vendor_slas (
  id uuid primary key default gen_random_uuid(),
  design_id uuid not null references public.invitation_designs (id) on delete cascade,
  min_qty int not null check (min_qty >= 1),
  max_qty int check (max_qty is null or max_qty >= min_qty),
  production_workdays int not null check (production_workdays >= 0),
  capacity_qty int check (capacity_qty is null or capacity_qty >= 1),
  buffer_days int not null default 0 check (buffer_days >= 0),
  cutoff_hour int check (cutoff_hour is null or cutoff_hour between 0 and 23),
  closed_weekdays int[] not null default '{}',
  holidays text[] not null default '{}',
  transit_days int check (transit_days is null or transit_days >= 0),
  verified_at timestamptz,
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vendor_slas_design_idx on public.vendor_slas (design_id, min_qty);

create trigger set_vendor_slas_updated_at
  before update on public.vendor_slas
  for each row execute function public.set_updated_at();

alter table public.vendor_slas enable row level security;

create policy vendor_slas_admin_all on public.vendor_slas
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Detail undangan per order (snapshot jawaban form + spesifikasi)
-- ---------------------------------------------------------------------------

create table if not exists public.invitation_order_details (
  order_id uuid unique not null references public.orders (id) on delete cascade,
  design_id uuid not null references public.invitation_designs (id) on delete restrict,
  design_snapshot jsonb not null check (jsonb_typeof(design_snapshot) = 'object'),
  event_type text not null check (event_type in ('pernikahan', 'ulang_tahun', 'lainnya')),
  quantity int check (quantity is null or quantity >= 1),
  selected_options jsonb not null default '[]'::jsonb check (jsonb_typeof(selected_options) = 'array'),
  answers jsonb not null check (jsonb_typeof(answers) = 'object'),
  recipient jsonb check (recipient is null or jsonb_typeof(recipient) = 'object'),
  estimate_snapshot jsonb check (estimate_snapshot is null or jsonb_typeof(estimate_snapshot) = 'object'),
  revisions_used int not null default 0 check (revisions_used >= 0),
  created_at timestamptz not null default now()
);

alter table public.invitation_order_details enable row level security;

create policy invitation_order_details_admin_all on public.invitation_order_details
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Ongkir: tagihan pengiriman terpisah dari harga produk
-- ---------------------------------------------------------------------------

create table if not exists public.shipping_quotes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  amount numeric(14, 2) not null check (amount > 0),
  courier_label text check (courier_label is null or char_length(courier_label) <= 120),
  estimated_transit_days int check (estimated_transit_days is null or estimated_transit_days >= 0),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  status text not null default 'pending_customer'
    check (status in ('pending_customer', 'approved', 'paid', 'rejected')),
  created_at timestamptz not null default now()
);

create index if not exists shipping_quotes_order_idx
  on public.shipping_quotes (order_id, created_at desc);

alter table public.shipping_quotes enable row level security;

create policy shipping_quotes_admin_all on public.shipping_quotes
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Preview/proof berversi (privat; persetujuan eksplisit pelanggan)
-- ---------------------------------------------------------------------------

create table if not exists public.order_previews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null check (kind in ('preview', 'proof')),
  version int not null check (version >= 1),
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  status text not null default 'sent'
    check (status in ('draft', 'sent', 'approved', 'changes_requested', 'superseded')),
  admin_note text check (admin_note is null or char_length(admin_note) <= 500),
  customer_note text check (customer_note is null or char_length(customer_note) <= 500),
  revision_charge_amount numeric(14, 2)
    check (revision_charge_amount is null or revision_charge_amount >= 0),
  revision_charge_approved boolean not null default false,
  sent_at timestamptz,
  responded_at timestamptz,
  created_at timestamptz not null default now(),
  unique (order_id, kind, version)
);

create index if not exists order_previews_order_idx
  on public.order_previews (order_id, kind, version desc);

alter table public.order_previews enable row level security;

create policy order_previews_admin_all on public.order_previews
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Produksi vendor & pengiriman fisik
-- ---------------------------------------------------------------------------

create table if not exists public.production_jobs (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders (id) on delete cascade,
  vendor_label text check (vendor_label is null or char_length(vendor_label) <= 120),
  status text not null default 'queued'
    check (status in ('queued', 'in_production', 'completed', 'issue')),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_production_jobs_updated_at
  before update on public.production_jobs
  for each row execute function public.set_updated_at();

alter table public.production_jobs enable row level security;

create policy production_jobs_admin_all on public.production_jobs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create table if not exists public.shipments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid unique not null references public.orders (id) on delete cascade,
  courier_label text not null check (char_length(courier_label) between 1 and 120),
  tracking_number text not null check (char_length(tracking_number) between 1 and 120),
  eta_date date,
  status text not null default 'shipped'
    check (status in ('shipped', 'delivered')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_shipments_updated_at
  before update on public.shipments
  for each row execute function public.set_updated_at();

alter table public.shipments enable row level security;

create policy shipments_admin_all on public.shipments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Publikasi undangan digital: konten tamu saja, tanpa PII pemesan
-- ---------------------------------------------------------------------------

create table if not exists public.invitation_publications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  content jsonb not null check (jsonb_typeof(content) = 'object'),
  is_published boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.invitation_publications enable row level security;

create policy invitation_publications_public_read on public.invitation_publications
  for select to anon, authenticated using (is_published or public.is_admin());
create policy invitation_publications_admin_write on public.invitation_publications
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Bucket privat untuk proof & foto pelanggan undangan.
insert into storage.buckets (id, name, public)
values ('invitation-proofs', 'invitation-proofs', false)
on conflict (id) do nothing;

drop policy if exists invitation_proofs_storage_admin_all on storage.objects;
create policy invitation_proofs_storage_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'invitation-proofs' and public.is_admin())
  with check (bucket_id = 'invitation-proofs' and public.is_admin());

-- ---------------------------------------------------------------------------
-- RPC pembuatan order undangan (service_role; harga dihitung ulang di SQL)
-- ---------------------------------------------------------------------------

create or replace function public.create_invitation_order(
  p_product_id uuid,
  p_design_id uuid,
  p_payment_method text,
  p_customer_name text,
  p_customer_email text,
  p_customer_whatsapp text,
  p_quantity int,
  p_option_ids uuid[],
  p_answers jsonb,
  p_recipient jsonb,
  p_estimate jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products%rowtype;
  v_design public.invitation_designs%rowtype;
  v_instruction public.payment_instructions%rowtype;
  v_tier public.invitation_pricing_tiers%rowtype;
  v_options jsonb := '[]'::jsonb;
  v_option public.invitation_design_options%rowtype;
  v_unit numeric;
  v_total numeric;
  v_kind text;
  v_group text;
  v_group_count int;
  v_token text;
  v_code text;
  v_order public.orders%rowtype;
  v_attempt int;
  v_opt_id uuid;
begin
  if p_payment_method not in ('dana', 'ovo', 'qris') then
    raise exception 'Metode pembayaran tidak dikenal.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_customer_name), '') = '' then
    raise exception 'Nama pemesan wajib diisi.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_customer_whatsapp), '') = '' then
    raise exception 'Nomor WhatsApp wajib diisi.' using errcode = '22023';
  end if;
  if p_answers is null or jsonb_typeof(p_answers) <> 'object'
     or coalesce(btrim(p_answers ->> 'listedName'), '') = ''
     or coalesce(btrim(p_answers ->> 'eventDateText'), '') = ''
     or coalesce(btrim(p_answers ->> 'eventTimeText'), '') = ''
     or coalesce(btrim(p_answers ->> 'locationText'), '') = ''
     or coalesce(p_answers ->> 'eventType', '') not in ('pernikahan', 'ulang_tahun', 'lainnya') then
    raise exception 'Data acara tidak lengkap.' using errcode = '22023';
  end if;

  select p.* into v_product
  from public.products p
  join public.categories c on c.id = p.category_id
  where p.id = p_product_id and p.status = 'published'
    and c.is_active and c.slug = 'undangan-desain';
  if not found then
    raise exception 'Produk tidak ditemukan atau tidak lagi tersedia.' using errcode = 'P0002';
  end if;

  select * into v_design from public.invitation_designs
  where id = p_design_id and product_id = v_product.id and is_published;
  if not found then
    raise exception 'Desain tidak ditemukan untuk produk ini.' using errcode = 'P0002';
  end if;
  v_kind := v_design.kind;

  if v_kind = 'print' then
    if p_quantity is null or p_quantity < 1 then
      raise exception 'Jumlah pieces wajib diisi.' using errcode = '22023';
    end if;
    if v_design.min_qty is not null and p_quantity < v_design.min_qty then
      raise exception 'Jumlah di bawah minimum desain.' using errcode = '22023';
    end if;
    if v_design.order_multiple is not null and v_design.order_multiple > 1
       and p_quantity % v_design.order_multiple <> 0 then
      raise exception 'Jumlah harus mengikuti aturan kelipatan desain.' using errcode = '22023';
    end if;
    if p_recipient is null or jsonb_typeof(p_recipient) <> 'object'
       or coalesce(btrim(p_recipient ->> 'recipientName'), '') = ''
       or coalesce(btrim(p_recipient ->> 'addressLine'), '') = ''
       or coalesce(btrim(p_recipient ->> 'city'), '') = ''
       or coalesce(btrim(p_recipient ->> 'province'), '') = ''
       or coalesce(btrim(p_recipient ->> 'postalCode'), '') = ''
       or coalesce(btrim(p_recipient ->> 'contactPhone'), '') = '' then
      raise exception 'Alamat penerima tidak lengkap.' using errcode = '22023';
    end if;

    select * into v_tier from public.invitation_pricing_tiers
    where design_id = v_design.id and p_quantity >= min_qty
      and (max_qty is null or p_quantity <= max_qty)
    limit 1;
    if not found then
      raise exception 'Jumlah berada di luar tier harga yang terkonfigurasi.' using errcode = '22023';
    end if;
    v_unit := v_tier.price_per_piece;

    -- Setiap grup opsi aktif wajib tepat satu pilihan milik desain ini.
    for v_group in select distinct group_key from public.invitation_design_options
                   where design_id = v_design.id and is_active loop
      select count(*) into v_group_count
      from public.invitation_design_options o
      where o.design_id = v_design.id and o.is_active and o.group_key = v_group
        and o.id = any (coalesce(p_option_ids, '{}'::uuid[]));
      if v_group_count <> 1 then
        raise exception 'Pilih tepat satu opsi untuk setiap grup spesifikasi.' using errcode = '22023';
      end if;
    end loop;

    if coalesce(array_length(coalesce(p_option_ids, '{}'::uuid[]), 1), 0) > 0 then
      for v_opt_id in select unnest(p_option_ids) loop
        select * into v_option from public.invitation_design_options
        where id = v_opt_id and design_id = v_design.id and is_active;
        if not found then
          raise exception 'Opsi terpilih tidak dimiliki desain ini.' using errcode = '22023';
        end if;
        v_unit := v_unit + v_option.price_delta_per_piece;
        v_options := v_options || jsonb_build_object(
          'optionId', v_option.id, 'group', v_option.group_key,
          'label', v_option.label, 'priceDeltaPerPiece', v_option.price_delta_per_piece);
      end loop;
    end if;
    v_total := v_unit * p_quantity;
  else
    -- Digital: harga dari desain (fallback harga paket produk).
    v_unit := coalesce(v_design.price_amount, (
      select min(price_amount) from public.product_plans
      where product_id = v_product.id and is_active and billing_type = 'one_time'));
    if v_unit is null then
      raise exception 'Harga desain belum dapat ditentukan server.' using errcode = 'P0002';
    end if;
    v_total := v_unit;
  end if;

  select * into v_instruction from public.payment_instructions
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
        order_code, order_kind, product_id, product_snapshot, customer_name,
        customer_email, customer_whatsapp, payment_method, instruction_snapshot,
        total_amount, access_token_hash, work_status, shipping_status,
        shipping_payment_status
      ) values (
        v_code,
        case when v_kind = 'print' then 'invitation_print' else 'invitation_digital' end,
        v_product.id,
        jsonb_strip_nulls(jsonb_build_object(
          'productId', v_product.id, 'name', v_product.name, 'slug', v_product.slug)),
        btrim(p_customer_name),
        nullif(lower(btrim(coalesce(p_customer_email, ''))), ''),
        btrim(p_customer_whatsapp),
        p_payment_method,
        jsonb_build_object(
          'method', v_instruction.method,
          'accountLabel', v_instruction.account_label,
          'accountDetail', v_instruction.account_detail,
          'instructions', v_instruction.instructions),
        v_total,
        encode(digest(v_token, 'sha256'), 'hex'),
        'waiting_payment',
        case when v_kind = 'print' then 'awaiting_quote' else 'none' end,
        case when v_kind = 'print' then 'pending_quote' else 'not_applicable' end
      )
      returning * into v_order;
      exit;
    exception when unique_violation then
      if v_attempt = 5 then raise; end if;
    end;
  end loop;

  insert into public.invitation_order_details (
    order_id, design_id, design_snapshot, event_type, quantity,
    selected_options, answers, recipient, estimate_snapshot)
  values (
    v_order.id, v_design.id,
    jsonb_build_object(
      'name', v_design.name, 'templateKey', v_design.template_key,
      'revisionLimit', v_design.revision_limit,
      'extraRevisionPrice', v_design.extra_revision_price),
    p_answers ->> 'eventType',
    case when v_kind = 'print' then p_quantity end,
    v_options, p_answers,
    case when v_kind = 'print' then p_recipient end,
    p_estimate);

  insert into public.order_events (order_id, actor_id, change, note)
  values (v_order.id, null, 'order:created', v_kind);

  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (v_order.id, 'whatsapp', v_order.customer_whatsapp, 'order_created',
    jsonb_build_object('orderCode', v_order.order_code));

  if v_order.customer_email is not null then
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values (v_order.id, 'email', v_order.customer_email, 'order_created',
      jsonb_build_object('orderCode', v_order.order_code));
  end if;

  return jsonb_build_object('order', to_jsonb(v_order), 'access_token', v_token);
end;
$$;

revoke execute on function public.create_invitation_order(uuid, uuid, text, text, text, text, int, uuid[], jsonb, jsonb, jsonb) from public;
grant execute on function public.create_invitation_order(uuid, uuid, text, text, text, text, int, uuid[], jsonb, jsonb, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- RPC admin: ongkir, verifikasi ongkir, preview/proof, publikasi, progres
-- ---------------------------------------------------------------------------

create or replace function public.admin_set_shipping_quote(
  p_order_id uuid,
  p_amount numeric,
  p_courier_label text,
  p_transit_days int,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_order public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'Nominal ongkir wajib positif.' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_order.order_kind <> 'invitation_print' then
    raise exception 'Ongkir hanya untuk undangan cetak.' using errcode = '22023';
  end if;
  if v_order.payment_status <> 'verified' then
    raise exception 'Pembayaran produk belum terverifikasi.' using errcode = '22023';
  end if;

  insert into public.shipping_quotes (order_id, amount, courier_label, estimated_transit_days, admin_note)
  values (p_order_id, p_amount, nullif(btrim(coalesce(p_courier_label, '')), ''),
    p_transit_days, nullif(btrim(coalesce(p_note, '')), ''));

  update public.orders
    set shipping_amount = p_amount,
        shipping_payment_status = 'quoted',
        shipping_status = 'awaiting_customer_approval'
    where id = p_order_id;

  insert into public.order_events (order_id, actor_id, change, note)
  values (p_order_id, auth.uid(), 'shipping_quote:set', p_note);

  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (p_order_id, 'whatsapp', v_order.customer_whatsapp, 'shipping_quote',
    jsonb_build_object('orderCode', v_order.order_code, 'amount', p_amount));

  if v_order.customer_email is not null then
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values (p_order_id, 'email', v_order.customer_email, 'shipping_quote',
      jsonb_build_object('orderCode', v_order.order_code, 'amount', p_amount));
  end if;

  select * into v_order from public.orders where id = p_order_id;
  return to_jsonb(v_order);
end;
$$;

revoke execute on function public.admin_set_shipping_quote(uuid, numeric, text, int, text) from public;
grant execute on function public.admin_set_shipping_quote(uuid, numeric, text, int, text) to authenticated;

create or replace function public.admin_review_shipping_proof(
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
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  if p_decision not in ('approve', 'reject') then
    raise exception 'Keputusan tidak dikenal.' using errcode = '22023';
  end if;
  select * into v_proof from public.payment_proofs where id = p_proof_id for update;
  if not found then raise exception 'Bukti tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_proof.kind <> 'shipping' or v_proof.status <> 'submitted' then
    raise exception 'Bukti ini sudah pernah ditinjau atau bukan bukti ongkir.' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = v_proof.order_id for update;

  if p_decision = 'reject' then
    if v_note is null then
      raise exception 'Penolakan wajib disertai catatan untuk pelanggan.' using errcode = '22023';
    end if;
    update public.payment_proofs
      set status = 'rejected', review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
      where id = v_proof.id;
    update public.orders
      set shipping_payment_status = 'rejected', shipping_status = 'on_hold'
      where id = v_order.id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (v_order.id, auth.uid(), 'shipping_payment:proof_submitted->rejected', v_note);
  else
    update public.payment_proofs
      set status = 'approved', review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
      where id = v_proof.id;
    update public.shipping_quotes
      set status = 'paid'
      where order_id = v_order.id and status = 'approved';
    update public.orders
      set shipping_payment_status = 'verified',
          shipping_status = 'processing',
          work_status = 'designing'
      where id = v_order.id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (v_order.id, auth.uid(), 'shipping_payment:proof_submitted->verified', v_note);
  end if;

  select * into v_order from public.orders where id = v_order.id;
  return to_jsonb(v_order);
end;
$$;

revoke execute on function public.admin_review_shipping_proof(uuid, text, text) from public;
grant execute on function public.admin_review_shipping_proof(uuid, text, text) to authenticated;

create or replace function public.admin_send_invitation_preview(
  p_order_id uuid,
  p_kind text,
  p_storage_path text,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_version int;
  v_preview public.order_previews%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  if p_kind not in ('preview', 'proof') then
    raise exception 'Jenis tidak dikenal.' using errcode = '22023';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_order.payment_status <> 'verified' then
    raise exception 'Pembayaran produk belum terverifikasi.' using errcode = '22023';
  end if;
  if v_order.order_kind = 'invitation_print' and v_order.shipping_payment_status <> 'verified' then
    raise exception 'Ongkir harus terverifikasi sebelum preview/proof dikirim.' using errcode = '22023';
  end if;

  update public.order_previews set status = 'superseded'
  where order_id = p_order_id and kind = p_kind and status = 'sent';

  select coalesce(max(version), 0) + 1 into v_version
  from public.order_previews where order_id = p_order_id and kind = p_kind;

  insert into public.order_previews (order_id, kind, version, storage_path, status, admin_note, sent_at)
  values (p_order_id, p_kind, v_version, p_storage_path, 'sent',
    nullif(btrim(coalesce(p_note, '')), ''), now())
  returning * into v_preview;

  update public.orders set work_status = 'preview_review' where id = p_order_id;

  insert into public.order_events (order_id, actor_id, change, note)
  values (p_order_id, auth.uid(), p_kind || ':v' || v_version || '_sent', p_note);

  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (p_order_id, 'whatsapp', v_order.customer_whatsapp,
    case when p_kind = 'proof' then 'proof_sent' else 'preview_sent' end,
    jsonb_build_object('orderCode', v_order.order_code, 'version', v_version));

  if v_order.customer_email is not null then
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values (p_order_id, 'email', v_order.customer_email,
      case when p_kind = 'proof' then 'proof_sent' else 'preview_sent' end,
      jsonb_build_object('orderCode', v_order.order_code, 'version', v_version));
  end if;

  return to_jsonb(v_preview);
end;
$$;

revoke execute on function public.admin_send_invitation_preview(uuid, text, text, text) from public;
grant execute on function public.admin_send_invitation_preview(uuid, text, text, text) to authenticated;

create or replace function public.admin_publish_invitation(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_detail public.invitation_order_details%rowtype;
  v_slug text;
  v_content jsonb;
  v_prefix text;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_order.order_kind <> 'invitation_digital' then
    raise exception 'Publikasi tautan hanya untuk undangan digital.' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.order_previews
    where order_id = p_order_id and kind = 'preview' and status = 'approved') then
    raise exception 'Preview belum disetujui pelanggan.' using errcode = '22023';
  end if;
  select * into v_detail from public.invitation_order_details where order_id = p_order_id;

  v_prefix := regexp_replace(lower(coalesce(v_detail.answers ->> 'listedName', 'undangan')), '[^a-z0-9]+', '-', 'g');
  v_prefix := trim(both '-' from v_prefix);
  if v_prefix = '' then v_prefix := 'undangan'; end if;
  v_slug := left(v_prefix, 50) || '-' || lower(substr(replace(v_order.order_code, '-', ''), -6));

  v_content := jsonb_build_object(
    'slug', v_slug,
    'templateKey', v_detail.design_snapshot ->> 'templateKey',
    'eventType', v_detail.answers ->> 'eventType',
    'listedName', v_detail.answers ->> 'listedName',
    'eventDateText', v_detail.answers ->> 'eventDateText',
    'eventTimeText', v_detail.answers ->> 'eventTimeText',
    'locationText', v_detail.answers ->> 'locationText',
    'mapsUrl', nullif(v_detail.answers ->> 'mapsUrl', ''),
    'invitationText', nullif(v_detail.answers ->> 'invitationText', ''),
    'additionalInfo', nullif(v_detail.answers ->> 'additionalInfo', ''),
    'rsvpContact', nullif(v_detail.answers ->> 'rsvpContact', ''));

  insert into public.invitation_publications (order_id, slug, content, is_published)
  values (p_order_id, v_slug, v_content, true)
  on conflict (order_id) do update set slug = excluded.slug, content = excluded.content, is_published = true;

  update public.orders set work_status = 'handoff' where id = p_order_id;

  insert into public.order_events (order_id, actor_id, change, note)
  values (p_order_id, auth.uid(), 'invitation:published', v_slug);

  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (p_order_id, 'whatsapp', v_order.customer_whatsapp, 'invitation_link',
    jsonb_build_object('orderCode', v_order.order_code, 'slug', v_slug));

  if v_order.customer_email is not null then
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values (p_order_id, 'email', v_order.customer_email, 'invitation_link',
      jsonb_build_object('orderCode', v_order.order_code, 'slug', v_slug));
  end if;

  return jsonb_build_object('slug', v_slug, 'content', v_content);
end;
$$;

revoke execute on function public.admin_publish_invitation(uuid) from public;
grant execute on function public.admin_publish_invitation(uuid) to authenticated;

create or replace function public.admin_update_invitation_progress(
  p_order_id uuid,
  p_action text,
  p_vendor_label text,
  p_courier_label text,
  p_tracking_number text,
  p_eta_date date,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare v_order public.orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;
  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;

  if p_action = 'start_production' then
    if v_order.order_kind <> 'invitation_print' then
      raise exception 'Produksi vendor hanya untuk cetak.' using errcode = '22023';
    end if;
    if v_order.work_status <> 'final_approved' and v_order.production_status = 'none' then
      raise exception 'Proof final belum disetujui pelanggan.' using errcode = '22023';
    end if;
    insert into public.production_jobs (order_id, vendor_label, status, note)
    values (p_order_id, nullif(btrim(coalesce(p_vendor_label, '')), ''), 'in_production', p_note)
    on conflict (order_id) do update
      set vendor_label = excluded.vendor_label, status = 'in_production', note = excluded.note;
    update public.orders
      set production_status = 'in_production', work_status = 'in_production', status = 'processing'
      where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'production:started', p_vendor_label);
  elsif p_action = 'complete_production' then
    if v_order.production_status <> 'in_production' then
      raise exception 'Produksi belum dimulai.' using errcode = '22023';
    end if;
    update public.production_jobs set status = 'completed', note = coalesce(p_note, note)
    where order_id = p_order_id;
    update public.orders
      set production_status = 'completed', work_status = 'quality_check'
      where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'production:completed_qc', p_note);
  elsif p_action = 'production_issue' then
    update public.production_jobs set status = 'issue', note = coalesce(p_note, note)
    where order_id = p_order_id;
    update public.orders set production_status = 'issue' where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'production:issue', p_note);
  elsif p_action = 'ship' then
    if v_order.production_status <> 'completed' then
      raise exception 'Produksi/QC belum selesai.' using errcode = '22023';
    end if;
    if coalesce(btrim(coalesce(p_courier_label, '')), '') = ''
       or coalesce(btrim(coalesce(p_tracking_number, '')), '') = '' then
      raise exception 'Kurir dan nomor resi wajib diisi.' using errcode = '22023';
    end if;
    insert into public.shipments (order_id, courier_label, tracking_number, eta_date, status)
    values (p_order_id, btrim(p_courier_label), btrim(p_tracking_number), p_eta_date, 'shipped')
    on conflict (order_id) do update
      set courier_label = excluded.courier_label,
          tracking_number = excluded.tracking_number,
          eta_date = excluded.eta_date, status = 'shipped';
    update public.orders
      set shipping_status = 'shipped', work_status = 'handoff', status = 'shipping'
      where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'shipment:shipped', p_courier_label || ' ' || p_tracking_number);
  elsif p_action = 'delivered' then
    if v_order.shipping_status <> 'shipped' then
      raise exception 'Order belum berstatus terkirim.' using errcode = '22023';
    end if;
    update public.shipments set status = 'delivered' where order_id = p_order_id;
    update public.orders
      set shipping_status = 'delivered', work_status = 'done',
          fulfillment_status = 'sent', status = 'completed'
      where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'shipment:delivered', p_note);
  elsif p_action = 'manual_handover' then
    if v_order.order_kind <> 'invitation_digital' then
      raise exception 'Serah terima manual berlaku untuk digital.' using errcode = '22023';
    end if;
    if not exists (select 1 from public.invitation_publications
                   where order_id = p_order_id and is_published) then
      raise exception 'Undangan digital belum diterbitkan.' using errcode = '22023';
    end if;
    update public.orders
      set fulfillment_status = 'sent', work_status = 'done', status = 'completed'
      where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'fulfillment:manual_handover', p_note);
  else
    raise exception 'Aksi progres tidak dikenal.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = p_order_id;
  return to_jsonb(v_order);
end;
$$;

revoke execute on function public.admin_update_invitation_progress(uuid, text, text, text, text, date, text) from public;
grant execute on function public.admin_update_invitation_progress(uuid, text, text, text, text, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Aksi pelanggan dengan token tamu (service_role dari Edge Function)
-- ---------------------------------------------------------------------------

create or replace function public.invitation_customer_action(
  p_order_code text,
  p_access_token text,
  p_action text,
  p_preview_id uuid,
  p_note text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_preview public.order_previews%rowtype;
  v_detail public.invitation_order_details%rowtype;
  v_used int;
begin
  select * into v_order from public.orders where order_code = p_order_code for update;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;
  if encode(digest(coalesce(p_access_token, ''), 'sha256'), 'hex') <> v_order.access_token_hash then
    raise exception 'Kode order atau token akses tidak cocok.' using errcode = '42501';
  end if;
  select * into v_detail from public.invitation_order_details where order_id = v_order.id;

  if p_action = 'approve_shipping' then
    if v_order.shipping_payment_status <> 'quoted' then
      raise exception 'Ongkir belum ditetapkan admin.' using errcode = '22023';
    end if;
    update public.shipping_quotes set status = 'approved'
    where order_id = v_order.id and status = 'pending_customer';
    update public.orders
      set shipping_payment_status = 'approved_by_customer',
          shipping_status = 'awaiting_shipping_payment'
      where id = v_order.id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (v_order.id, null, 'shipping_quote:customer_approved', null);
  elsif p_action in ('approve_preview', 'request_revision') then
    select * into v_preview from public.order_previews
    where id = p_preview_id and order_id = v_order.id for update;
    if not found or v_preview.status <> 'sent' then
      raise exception 'Preview tidak sedang menunggu tanggapan.' using errcode = '22023';
    end if;
    if p_action = 'approve_preview' then
      update public.order_previews
        set status = 'approved', customer_note = nullif(btrim(coalesce(p_note, '')), ''), responded_at = now()
        where id = v_preview.id;
      update public.orders set work_status = 'final_approved' where id = v_order.id;
      if v_preview.kind = 'proof' then
        update public.orders set production_status = 'queued' where id = v_order.id;
        insert into public.production_jobs (order_id, status)
        values (v_order.id, 'queued')
        on conflict (order_id) do nothing;
      end if;
      insert into public.order_events (order_id, actor_id, change, note)
      values (v_order.id, null, v_preview.kind || ':v' || v_preview.version || '_approved', p_note);
    else
      update public.order_previews
        set status = 'changes_requested', customer_note = nullif(btrim(coalesce(p_note, '')), ''),
            responded_at = now()
        where id = v_preview.id;
      v_used := coalesce(v_detail.revisions_used, 0);
      if v_used < coalesce((v_detail.design_snapshot ->> 'revisionLimit')::int, 0) then
        update public.invitation_order_details set revisions_used = v_used + 1 where order_id = v_order.id;
        update public.orders set work_status = 'revision' where id = v_order.id;
        insert into public.order_events (order_id, actor_id, change, note)
        values (v_order.id, null, v_preview.kind || ':revision_requested_free', p_note);
      elsif (v_detail.design_snapshot ->> 'extraRevisionPrice') is not null then
        update public.order_previews
          set revision_charge_amount = (v_detail.design_snapshot ->> 'extraRevisionPrice')::numeric
          where id = v_preview.id;
        update public.orders set work_status = 'revision_charge_pending' where id = v_order.id;
        insert into public.order_events (order_id, actor_id, change, note)
        values (v_order.id, null, v_preview.kind || ':revision_charge_pending', p_note);
      else
        update public.orders set work_status = 'revision' where id = v_order.id;
        insert into public.order_events (order_id, actor_id, change, note)
        values (v_order.id, null, v_preview.kind || ':revision_requested_unpriced', p_note);
      end if;
    end if;
  elsif p_action = 'approve_revision_charge' then
    select * into v_preview from public.order_previews
    where id = p_preview_id and order_id = v_order.id for update;
    if not found or v_preview.revision_charge_amount is null or v_preview.revision_charge_approved then
      raise exception 'Tidak ada biaya revisi yang menunggu persetujuan.' using errcode = '22023';
    end if;
    update public.order_previews set revision_charge_approved = true where id = v_preview.id;
    update public.invitation_order_details set revisions_used = revisions_used + 1 where order_id = v_order.id;
    update public.orders set work_status = 'revision' where id = v_order.id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (v_order.id, null, 'revision:charge_approved', 'Rp' || v_preview.revision_charge_amount::text);
  else
    raise exception 'Aksi pelanggan tidak dikenal.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = v_order.id;
  return to_jsonb(v_order);
end;
$$;

revoke execute on function public.invitation_customer_action(text, text, text, uuid, text) from public;
grant execute on function public.invitation_customer_action(text, text, text, uuid, text) to service_role;

comment on table public.shipping_quotes is
  'Ongkir terpisah dari pembayaran produk (D-27/D-28): disetujui pelanggan lalu dibayar dengan bukti tersendiri sebelum produksi.';
comment on table public.invitation_publications is
  'Konten publik undangan digital untuk tamu; dilarang memuat PII pemesan, data admin, atau bukti pembayaran.';
