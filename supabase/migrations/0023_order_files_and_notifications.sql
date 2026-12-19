-- 0023: Order files + Notification delivery Edge Function (Email first, D-20).
-- order_files: metadata file hasil/referensi/bukti pelanggan (storage privat, signed URL).
-- Notification delivery: memproses notification_outbox via cron/resque, kirim email (Resend/SendGrid),
-- WhatsApp nanti (D-20). Retry terbatas, kegagalan tidak ubah status bisnis (D-30).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Order Files (metadata file di storage privat)
-- ---------------------------------------------------------------------------

create table if not exists public.order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null
    check (kind in ('photo', 'reference', 'proof', 'result', 'document', 'mockup', 'video', 'other')),
  storage_path text not null check (char_length(storage_path) between 1 and 500),
  file_name text not null check (char_length(file_name) between 1 and 255),
  content_type text not null,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  uploaded_by uuid references public.profiles (id) on delete set null,
  is_customer_upload boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists order_files_order_idx on public.order_files (order_id, kind, created_at desc);

alter table public.order_files enable row level security;

create policy order_files_admin_all on public.order_files
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Customer bisa baca file milik order-nya via RPC (token) — tidak ada policy SELECT anon
-- Penulisan customer via Edge Function service_role

-- ---------------------------------------------------------------------------
-- Storage bucket privat untuk file order
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public)
values ('order-files', 'order-files', false)
on conflict (id) do nothing;

drop policy if exists order_files_storage_admin_all on storage.objects;
create policy order_files_storage_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'order-files' and public.is_admin())
  with check (bucket_id = 'order-files' and public.is_admin());

-- ---------------------------------------------------------------------------
-- Notification delivery status enum update (sudah ada di 0017/0018)
-- Tambah template baru untuk service_request
-- ---------------------------------------------------------------------------

alter table public.notification_outbox drop constraint if exists notification_outbox_template_check;
alter table public.notification_outbox
  add constraint notification_outbox_template_check
  check (template in (
    'order_created', 'proof_received', 'payment_rejected', 'delivery_link', 'delivery_resent',
    'shipping_quote', 'preview_sent', 'proof_sent', 'invitation_link',
    'request_created', 'quotation_sent', 'request_rejected'
  ));

-- ---------------------------------------------------------------------------
-- RPC: Generate signed URL untuk file order (service_role/admin)
-- ---------------------------------------------------------------------------

create or replace function public.generate_order_file_signed_url(
  p_file_id uuid,
  p_expires_in_seconds int default 3600
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_file public.order_files%rowtype;
  v_url text;
begin
  select * into v_file from public.order_files where id = p_file_id;
  if not found then
    raise exception 'File tidak ditemukan.' using errcode = 'P0002';
  end if;

  -- Signed URL via Supabase Storage
  v_url := (
    select signed_url from storage.create_signed_url('order-files', v_file.storage_path, p_expires_in_seconds)
  );

  return jsonb_build_object('signedUrl', v_url, 'expiresAt', now() + (p_expires_in_seconds || ' seconds')::interval, 'fileName', v_file.file_name);
end;
$$;

revoke execute on function public.generate_order_file_signed_url(uuid, int) from public;
grant execute on function public.generate_order_file_signed_url(uuid, int) to service_role, authenticated;

-- ---------------------------------------------------------------------------
-- RPC: Admin upload file hasil ke order
-- ---------------------------------------------------------------------------

create or replace function public.admin_upload_order_file(
  p_order_id uuid,
  p_kind text,
  p_storage_path text,
  p_file_name text,
  p_content_type text,
  p_size_bytes bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_file public.order_files%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;

  insert into public.order_files (order_id, kind, storage_path, file_name, content_type, size_bytes, uploaded_by, is_customer_upload)
  values (p_order_id, p_kind, p_storage_path, p_file_name, p_content_type, p_size_bytes, auth.uid(), false)
  returning * into v_file;

  insert into public.order_events (order_id, actor_id, change, note)
  values (p_order_id, auth.uid(), 'file:uploaded', p_kind || ':' || p_file_name);

  return to_jsonb(v_file);
end;
$$;

revoke execute on function public.admin_upload_order_file(uuid, text, text, text, text, bigint) from public;
grant execute on function public.admin_upload_order_file(uuid, text, text, text, text, bigint) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC: Customer upload file referensi/foto (via Edge Function service_role)
-- ---------------------------------------------------------------------------

create or replace function public.customer_upload_order_file(
  p_order_code text,
  p_access_token text,
  p_kind text,
  p_storage_path text,
  p_file_name text,
  p_content_type text,
  p_size_bytes bigint
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_file public.order_files%rowtype;
begin
  select * into v_order from public.orders where order_code = p_order_code;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;
  if encode(digest(coalesce(p_access_token, ''), 'sha256'), 'hex') <> v_order.access_token_hash then
    raise exception 'Kode order atau token akses tidak cocok.' using errcode = '42501';
  end if;
  if p_kind not in ('photo', 'reference', 'document', 'mockup', 'video', 'other') then
    raise exception 'Jenis file tidak valid untuk upload pelanggan.' using errcode = '22023';
  end if;
  if p_size_bytes > 5242880 then
    raise exception 'Ukuran file melebihi 5 MB.' using errcode = '22023';
  end if;

  insert into public.order_files (order_id, kind, storage_path, file_name, content_type, size_bytes, is_customer_upload)
  values (v_order.id, p_kind, p_storage_path, p_file_name, p_content_type, p_size_bytes, true)
  returning * into v_file;

  insert into public.order_events (order_id, actor_id, change, note)
  values (v_order.id, null, 'file:customer_uploaded', p_kind || ':' || p_file_name);

  return to_jsonb(v_file);
end;
$$;

revoke execute on function public.customer_upload_order_file(text, text, text, text, text, text, bigint) from public;
grant execute on function public.customer_upload_order_file(text, text, text, text, text, text, bigint) to service_role;

comment on table public.order_files is
  'Metadata file order (hasil, referensi, bukti pelanggan). Berkas di storage privat order-files, akses via signed URL.';
comment on function public.generate_order_file_signed_url is
  'Generate signed URL untuk download file order (umur default 1 jam). Dipakai Edge Function delivery & admin panel.';