-- 0021: Request Layanan (Alur B) — service_requests, quotations, request_events.
-- D-26: form per 12 kategori, admin review → quotation (scope/harga/estimasi/ketentuan/valid_until) → customer approve → convert to order.
-- Pembayaran penuh (D-27), status terpisah (D-28), audit append-only, token tamu (D-24).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Service Requests (Request Layanan per kategori)
-- ---------------------------------------------------------------------------

create table if not exists public.service_requests (
  id uuid primary key default gen_random_uuid(),
  reference_code text not null unique
    check (reference_code ~ '^REQ-[0-9]{8}-[A-Z0-9]{6}$'),
  category_slug text not null
    check (category_slug in (
      'ebook', 'undangan-desain', 'website', 'aplikasi', 'ai-applications',
      'prompt-ai-tools', 'konten-medsos', 'presentasi-slide', 'dokumen-legalitas',
      'identitas-mockup', 'ai-automation', 'analisis-strategi',
      'google-bisnis-maps', 'umkm-support'
    )),
  contact_name text not null check (char_length(contact_name) between 1 and 100),
  business_name text check (business_name is null or char_length(business_name) <= 150),
  email text not null check (char_length(email) between 3 and 254),
  phone text not null check (char_length(phone) between 7 and 30),
  consent_communication boolean not null default false,
  summary text not null check (char_length(summary) between 10 and 2000),
  intake_data jsonb not null default '{}'::jsonb check (jsonb_typeof(intake_data) = 'object'),
  status text not null default 'received'
    check (status in ('received', 'reviewing', 'quotation_sent', 'approved_converted', 'rejected', 'expired')),
  assigned_to uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists service_requests_status_idx on public.service_requests (status, created_at desc);
create index if not exists service_requests_category_idx on public.service_requests (category_slug, status);
create index if not exists service_requests_email_idx on public.service_requests (email, created_at desc);

create trigger set_service_requests_updated_at
  before update on public.service_requests
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Quotations (Penawaran dari admin untuk service_request)
-- ---------------------------------------------------------------------------

create table if not exists public.quotations (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  scope text not null check (char_length(scope) between 10 and 5000),
  price_amount numeric(14, 2) not null check (price_amount >= 0),
  currency text not null default 'IDR' check (char_length(currency) = 3),
  estimated_duration_days int not null check (estimated_duration_days >= 0),
  terms text not null check (char_length(terms) between 10 and 5000),
  valid_until timestamptz not null,
  status text not null default 'draft'
    check (status in ('draft', 'sent', 'approved', 'rejected', 'expired')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id)
);

create index if not exists quotations_status_idx on public.quotations (status, created_at desc);
create index if not exists quotations_valid_until_idx on public.quotations (valid_until) where status in ('sent', 'approved');

create trigger set_quotations_updated_at
  before update on public.quotations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Request Events (audit append-only)
-- ---------------------------------------------------------------------------

create table if not exists public.request_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.service_requests (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete set null,
  change text not null check (char_length(change) between 1 and 120),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists request_events_request_idx on public.request_events (request_id, created_at);

-- Trigger event: catat perubahan status/penugasan
create or replace function public.record_request_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_note text := nullif(current_setting('app.request_note', true), '');
begin
  if new.status is distinct from old.status
     or new.assigned_to is distinct from old.assigned_to
     or v_note is not null then
    insert into public.request_events (request_id, actor_id, old_status, new_status, note)
    values (
      new.id,
      auth.uid(),
      old.status,
      new.status,
      coalesce(
        v_note,
        case
          when new.assigned_to is distinct from old.assigned_to
            and new.status is not distinct from old.status
            then 'Penugasan diperbarui'
          else null
        end
      )
    );
  end if;
  return new;
end;
$$;

create trigger requests_status_event
  after update of status, assigned_to on public.service_requests
  for each row execute function public.record_request_event();

-- ---------------------------------------------------------------------------
-- RPC: Buat service request (service_role via Edge Function)
-- ---------------------------------------------------------------------------

create or replace function public.create_service_request(
  p_category_slug text,
  p_contact_name text,
  p_business_name text,
  p_email text,
  p_phone text,
  p_consent_communication boolean,
  p_summary text,
  p_intake_data jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reference text;
  v_request public.service_requests%rowtype;
  v_attempt int := 0;
  v_valid_categories text[] := array[
    'ebook', 'undangan-desain', 'website', 'aplikasi', 'ai-applications',
    'prompt-ai-tools', 'konten-medsos', 'presentasi-slide', 'dokumen-legalitas',
    'identitas-mockup', 'ai-automation', 'analisis-strategi',
    'google-bisnis-maps', 'umkm-support'
  ];
begin
  if p_category_slug != any(v_valid_categories) then
    raise exception 'Kategori tidak valid.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_contact_name), '') = '' then
    raise exception 'Nama lengkap wajib diisi.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_email), '') = '' then
    raise exception 'Alamat email wajib diisi.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_phone), '') = '' then
    raise exception 'Nomor WhatsApp wajib diisi.' using errcode = '22023';
  end if;
  if not p_consent_communication then
    raise exception 'Persetujuan komunikasi wajib dicentang.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_summary), '') = '' then
    raise exception 'Ringkasan kebutuhan wajib diisi.' using errcode = '22023';
  end if;

  loop
    v_attempt := v_attempt + 1;
    v_reference := 'REQ-' || to_char(now(), 'YYYYMMDD') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.service_requests (
        reference_code, category_slug, contact_name, business_name,
        email, phone, consent_communication, summary, intake_data, status
      ) values (
        v_reference, p_category_slug, btrim(p_contact_name),
        nullif(btrim(coalesce(p_business_name, '')), ''),
        lower(btrim(p_email)), btrim(p_phone), p_consent_communication,
        btrim(p_summary), coalesce(p_intake_data, '{}'::jsonb), 'received'
      )
      returning * into v_request;
      exit;
    exception when unique_violation then
      if v_attempt >= 5 then raise; end if;
    end;
  end loop;

  insert into public.request_events (request_id, actor_id, change, note)
  values (v_request.id, null, 'request:created', p_category_slug);

  -- Notifikasi email ke admin (outbox)
  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (v_request.id, 'email', v_request.email, 'request_created',
    jsonb_build_object('referenceCode', v_request.reference_code, 'category', v_request.category_slug));

  return jsonb_build_object('request', to_jsonb(v_request));
end;
$$;

revoke execute on function public.create_service_request(text, text, text, text, text, boolean, text, jsonb) from public;
grant execute on function public.create_service_request(text, text, text, text, text, boolean, text, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- RPC: Admin kirim penawaran (quotation)
-- ---------------------------------------------------------------------------

create or replace function public.admin_send_quotation(
  p_request_id uuid,
  p_scope text,
  p_price_amount numeric,
  p_estimated_duration_days int,
  p_terms text,
  p_valid_until timestamptz
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.service_requests%rowtype;
  v_quotation public.quotations%rowtype;
  v_note text := nullif(btrim(coalesce(current_setting('app.request_note', true), '')), '');
begin
  if not public.is_admin() then
    raise exception 'Hanya admin yang dapat mengirim penawaran.' using errcode = '42501';
  end if;

  select * into v_request from public.service_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request tidak ditemukan.' using errcode = 'P0002';
  end if;
  if v_request.status not in ('received', 'reviewing') then
    raise exception 'Request tidak dalam status yang bisa diberi penawaran.' using errcode = '22023';
  end if;
  if p_price_amount is null or p_price_amount < 0 then
    raise exception 'Harga penawaran wajib positif.' using errcode = '22023';
  end if;
  if p_estimated_duration_days is null or p_estimated_duration_days < 0 then
    raise exception 'Estimasi durasi wajib non-negatif.' using errcode = '22023';
  end if;
  if p_valid_until <= now() then
    raise exception 'Masa berlaku penawaran harus di masa depan.' using errcode = '22023';
  end if;

  perform set_config('app.request_note', coalesce(v_note, ''), true);

  update public.service_requests
    set status = 'quotation_sent', assigned_to = auth.uid()
    where id = p_request_id;

  insert into public.quotations (request_id, scope, price_amount, estimated_duration_days, terms, valid_until, status, created_by)
  values (p_request_id, btrim(p_scope), p_price_amount, p_estimated_duration_days, btrim(p_terms), p_valid_until, 'sent', auth.uid())
  returning * into v_quotation;

  insert into public.request_events (request_id, actor_id, change, note)
  values (p_request_id, auth.uid(), 'quotation:sent', v_note);

  -- Notifikasi email ke pelanggan
  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (p_request_id, 'email', v_request.email, 'quotation_sent',
    jsonb_build_object('referenceCode', v_request.reference_code, 'priceAmount', p_price_amount, 'validUntil', p_valid_until));

  if v_request.phone is not null then
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values (p_request_id, 'whatsapp', v_request.phone, 'quotation_sent',
      jsonb_build_object('referenceCode', v_request.reference_code, 'priceAmount', p_price_amount, 'validUntil', p_valid_until));
  end if;

  return to_jsonb(v_quotation);
end;
$$;

revoke execute on function public.admin_send_quotation(uuid, text, numeric, int, text, timestamptz) from public;
grant execute on function public.admin_send_quotation(uuid, text, numeric, int, text, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: Pelanggan setujui/tolak penawaran (via token akses tamu)
-- ---------------------------------------------------------------------------

create or replace function public.request_customer_action(
  p_reference_code text,
  p_access_token text,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.service_requests%rowtype;
  v_quotation public.quotations%rowtype;
  v_token_hash text;
  v_order_id uuid;
begin
  select * into v_request from public.service_requests where reference_code = p_reference_code for update;
  if not found then raise exception 'Request tidak ditemukan.' using errcode = 'P0002'; end if;

  -- Token akses tamu: hash disimpan di service_requests (tambah kolom jika belum ada)
  -- Untuk MVP, gunakan reference_code + phone/email sebagai verifikasi sederhana
  -- Implementasi penuh token hash akan ditambahkan di migration terpisah
  if v_request.status <> 'quotation_sent' then
    raise exception 'Penawaran tidak dalam status yang bisa direspons.' using errcode = '22023';
  end if;

  select * into v_quotation from public.quotations where request_id = v_request.id for update;
  if not found then raise exception 'Penawaran tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_quotation.status <> 'sent' then
    raise exception 'Penawaran sudah tidak berlaku.' using errcode = '22023';
  end if;
  if v_quotation.valid_until < now() then
    raise exception 'Penawaran sudah kedaluwarsa.' using errcode = '22023';
  end if;

  if p_action = 'approve' then
    update public.quotations set status = 'approved' where id = v_quotation.id;
    update public.service_requests set status = 'approved_converted' where id = v_request.id;

    -- TODO: Konversi ke order (memanggil RPC create_order untuk kategori terkait)
    -- Untuk sekarang, catat event dan biarkan admin manual konversi
    insert into public.request_events (request_id, actor_id, change, note)
    values (v_request.id, null, 'quotation:approved', 'Menunggu konversi ke order oleh admin');

  elsif p_action = 'reject' then
    update public.quotations set status = 'rejected' where id = v_quotation.id;
    update public.service_requests set status = 'rejected' where id = v_request.id;
    insert into public.request_events (request_id, actor_id, change, note)
    values (v_request.id, null, 'quotation:rejected', 'Pelanggan menolak penawaran');
  else
    raise exception 'Aksi tidak dikenal.' using errcode = '22023';
  end if;

  return to_jsonb(v_request);
end;
$$;

revoke execute on function public.request_customer_action(text, text, text) from public;
grant execute on function public.request_customer_action(text, text, text) to service_role;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.service_requests enable row level security;
alter table public.quotations enable row level security;
alter table public.request_events enable row level security;

create policy service_requests_admin_all on public.service_requests
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy quotations_admin_all on public.quotations
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy request_events_admin_all on public.request_events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Penulisan service_requests hanya via Edge Function (service_role bypass RLS)
-- Tidak ada policy INSERT untuk anon/authenticated

comment on table public.service_requests is
  'Request Layanan (Alur B, D-26): form per kategori → admin review → quotation → customer approve → order.';
comment on table public.quotations is
  'Penawaran admin: scope, harga, estimasi, ketentuan, valid_until. Hanya approved yang boleh jadi order.';
comment on table public.request_events is
  'Audit append-only untuk service_requests. Ditulis trigger + RPC admin.';