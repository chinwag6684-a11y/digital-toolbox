-- 0022: Ekstensi order katalog untuk 10 kategori lain (Alur A).
-- Menambah order_kind, tabel detail generik, dan RPC create_order per kategori.
-- Mengikuti pola 0017/0018: snapshot server, harga server, status terpisah (D-28),
-- token tamu (D-24), outbox notifikasi (D-30), pembayaran manual penuh (D-27).

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Perluas order_kind di tabel orders (sudah ada dari 0017/0018)
-- ---------------------------------------------------------------------------

alter table public.orders drop constraint if exists orders_order_kind_check;
alter table public.orders
  add constraint orders_order_kind_check
  check (order_kind in (
    'ebook',
    'invitation_digital', 'invitation_print',
    'website', 'aplikasi', 'ai_applications', 'prompt_ai_tools',
    'konten_medsos', 'presentasi_slide', 'dokumen_legalitas',
    'identitas_mockup', 'ai_automation', 'analisis_strategi',
    'google_bisnis_maps', 'umkm_support'
  ));

create index if not exists orders_kind_idx on public.orders (order_kind, status, created_at desc);

-- ---------------------------------------------------------------------------
-- Detail order generik per kategori (snapshot jawaban form + spesifikasi)
-- ---------------------------------------------------------------------------

create table if not exists public.order_details (
  order_id uuid unique not null references public.orders (id) on delete cascade,
  order_kind text not null,
  intake_snapshot jsonb not null check (jsonb_typeof(intake_snapshot) = 'object'),
  estimate_snapshot jsonb check (estimate_snapshot is null or jsonb_typeof(estimate_snapshot) = 'object'),
  work_config jsonb not null default '{}'::jsonb check (jsonb_typeof(work_config) = 'object'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger set_order_details_updated_at
  before update on public.order_details
  for each row execute function public.set_updated_at();

alter table public.order_details enable row level security;
create policy order_details_admin_all on public.order_details
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------------
-- Estimasi durasi per paket (wajib D-23) — tambah kolom di product_plans
-- ---------------------------------------------------------------------------

alter table public.product_plans
  add column if not exists estimated_duration_days int check (estimated_duration_days >= 0);

comment on column public.product_plans.estimated_duration_days is
  'Wajib per D-23. Digunakan hitung estimated_completion_at saat order dibuat (snapshot ke order.estimated_completion_at).';

-- ---------------------------------------------------------------------------
-- RPC pembuatan order generik (service_role; dipanggil Edge Function create-order)
-- Parameter intake_data bersifat jsonb, distrukturkan per kategori di sisi server.
-- ---------------------------------------------------------------------------

create or replace function public.create_generic_order(
  p_product_id uuid,
  p_plan_id uuid,
  p_order_kind text,
  p_payment_method text,
  p_customer_name text,
  p_customer_email text,
  p_customer_whatsapp text,
  p_intake_data jsonb,
  p_estimate jsonb default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_valid_kinds text[] := array[
    'website', 'aplikasi', 'ai_applications', 'prompt_ai_tools',
    'konten_medsos', 'presentasi_slide', 'dokumen_legalitas',
    'identitas_mockup', 'ai_automation', 'analisis_strategi',
    'google_bisnis_maps', 'umkm_support'
  ];
  v_product public.products%rowtype;
  v_category_slug text;
  v_plan public.product_plans%rowtype;
  v_instruction public.payment_instructions%rowtype;
  v_price numeric;
  v_token text;
  v_code text;
  v_order public.orders%rowtype;
  v_attempt int;
  v_work_config jsonb;
  v_estimated_completion timestamptz;
begin
  -- Validasi kategori
  if p_order_kind != any(v_valid_kinds) then
    raise exception 'Jenis order tidak valid untuk RPC ini.' using errcode = '22023';
  end if;
  if p_payment_method not in ('dana', 'ovo', 'qris') then
    raise exception 'Metode pembayaran tidak dikenal.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_customer_name), '') = '' then
    raise exception 'Nama lengkap wajib diisi.' using errcode = '22023';
  end if;
  if coalesce(btrim(p_customer_whatsapp), '') = '' then
    raise exception 'Nomor WhatsApp wajib diisi.' using errcode = '22023';
  end if;
  if p_intake_data is null or jsonb_typeof(p_intake_data) <> 'object' then
    raise exception 'Data pemesanan tidak valid.' using errcode = '22023';
  end if;

  -- Ambil produk + kategori
  select p.* into v_product
  from public.products p
  join public.categories c on c.id = p.category_id
  where p.id = p_product_id
    and p.status = 'published'
    and c.is_active
    and c.slug = p_order_kind;

  if not found then
    raise exception 'Produk tidak ditemukan atau tidak lagi tersedia.' using errcode = 'P0002';
  end if;

  -- Ambil paket
  select * into v_plan
  from public.product_plans
  where id = p_plan_id and product_id = v_product.id and is_active;
  if not found then
    raise exception 'Paket tidak ditemukan atau tidak aktif.' using errcode = 'P0002';
  end if;

  -- Harga server: dari plan.price_amount
  v_price := v_plan.price_amount;
  if v_price is null then
    raise exception 'Harga paket tidak tersedia (custom_quote tidak didukung order langsung).' using errcode = 'P0002';
  end if;

  -- Estimasi durasi dari plan (wajib D-23)
  if v_plan.estimated_duration_days is null then
    raise exception 'Estimasi durasi paket belum dikonfigurasi.' using errcode = 'P0002';
  end if;
  v_estimated_completion := now() + (v_plan.estimated_duration_days || ' days')::interval;

  -- Instruksi pembayaran
  select * into v_instruction
  from public.payment_instructions
  where method = p_payment_method and is_active;
  if not found then
    raise exception 'Instruksi pembayaran untuk metode ini belum dikonfigurasi.' using errcode = 'P0002';
  end if;

  -- Konfigurasi kerja per kategori (untuk admin tracking)
  v_work_config := case p_order_kind
    when 'website' then jsonb_build_object(
      'stages', '["brief","design","develop","review","deploy"]'::jsonb,
      'hasPreview', true, 'hasRevisions', true, 'maxRevisions', 2
    )
    when 'aplikasi' then jsonb_build_object(
      'stages', '["setup","configure","test","train","handoff"]'::jsonb,
      'hasPreview', false, 'hasRevisions', false
    )
    when 'ai_applications' then jsonb_build_object(
      'stages', '["provision","configure","test","activate"]'::jsonb,
      'hasPreview', false, 'hasRevisions', false
    )
    when 'prompt_ai_tools' then jsonb_build_object(
      'stages', '["deliver","guide"]'::jsonb,
      'hasPreview', false, 'hasRevisions', false
    )
    when 'konten_medsos' then jsonb_build_object(
      'stages', '["strategy","calendar","create","review","schedule"]'::jsonb,
      'hasPreview', true, 'hasRevisions', true, 'maxRevisions', 2
    )
    when 'presentasi_slide' then jsonb_build_object(
      'stages', '["outline","design","review","finalize"]'::jsonb,
      'hasPreview', true, 'hasRevisions', true, 'maxRevisions', 2
    )
    when 'dokumen_legalitas' then jsonb_build_object(
      'stages', '["draft","review","finalize"]'::jsonb,
      'hasPreview', true, 'hasRevisions', true, 'maxRevisions', 3
    )
    when 'identitas_mockup' then jsonb_build_object(
      'stages', '["concept","design","mockup","review","finalize"]'::jsonb,
      'hasPreview', true, 'hasRevisions', true, 'maxRevisions', 3
    )
    when 'ai_automation' then jsonb_build_object(
      'stages', '["analyze","build","test","deploy","monitor"]'::jsonb,
      'hasPreview', false, 'hasRevisions', true, 'maxRevisions', 1
    )
    when 'analisis_strategi' then jsonb_build_object(
      'stages', '["discovery","analyze","report","present"]'::jsonb,
      'hasPreview', true, 'hasRevisions', true, 'maxRevisions', 2
    )
    when 'google_bisnis_maps' then jsonb_build_object(
      'stages', '["setup","optimize","verify","report"]'::jsonb,
      'hasPreview', false, 'hasRevisions', false
    )
    when 'umkm_support' then jsonb_build_object(
      'stages', '["brief","design","produce","deliver"]'::jsonb,
      'hasPreview', true, 'hasRevisions', true, 'maxRevisions', 2
    )
    else '{}'::jsonb
  end;

  v_token := encode(gen_random_bytes(24), 'hex');

  for v_attempt in 1..5 loop
    v_code := 'ORD-' || to_char(now(), 'YYYYMMDD') || '-'
      || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.orders (
        order_code, order_kind, product_id, product_snapshot,
        customer_name, customer_email, customer_whatsapp,
        payment_method, instruction_snapshot, total_amount,
        access_token_hash, work_status, fulfillment_status,
        estimated_completion_at
      ) values (
        v_code,
        p_order_kind,
        v_product.id,
        jsonb_strip_nulls(jsonb_build_object(
          'productId', v_product.id,
          'name', v_product.name,
          'slug', v_product.slug,
          'planId', v_plan.id,
          'planName', v_plan.name,
          'planBillingType', v_plan.billing_type
        )),
        btrim(p_customer_name),
        nullif(lower(btrim(coalesce(p_customer_email, ''))), ''),
        btrim(p_customer_whatsapp),
        p_payment_method,
        jsonb_build_object(
          'method', v_instruction.method,
          'accountLabel', v_instruction.account_label,
          'accountDetail', v_instruction.account_detail,
          'instructions', v_instruction.instructions
        ),
        v_price,
        encode(digest(v_token, 'sha256'), 'hex'),
        'waiting_payment',
        'pending',
        v_estimated_completion
      )
      returning * into v_order;
      exit;
    exception when unique_violation then
      if v_attempt = 5 then raise; end if;
    end;
  end loop;

  -- Detail order (intake + estimate + work_config)
  insert into public.order_details (order_id, order_kind, intake_snapshot, estimate_snapshot, work_config)
  values (v_order.id, p_order_kind, p_intake_data, p_estimate, v_work_config);

  -- Audit event
  insert into public.order_events (order_id, actor_id, change, note)
  values (v_order.id, null, 'order:created', p_order_kind);

  -- Notifikasi outbox (email)
  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (v_order.id, 'email', v_order.customer_email, 'order_created',
    jsonb_build_object('orderCode', v_order.order_code, 'kind', p_order_kind));

  -- WhatsApp jika nomor ada
  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values (v_order.id, 'whatsapp', v_order.customer_whatsapp, 'order_created',
    jsonb_build_object('orderCode', v_order.order_code, 'kind', p_order_kind));

  return jsonb_build_object('order', to_jsonb(v_order), 'access_token', v_token);
end;
$$;

revoke execute on function public.create_generic_order(uuid, uuid, text, text, text, text, text, jsonb, jsonb) from public;
grant execute on function public.create_generic_order(uuid, uuid, text, text, text, text, text, jsonb, jsonb) to service_role;

-- ---------------------------------------------------------------------------
-- RPC Admin: Update progress order generik (work_status, fulfillment_status)
-- ---------------------------------------------------------------------------

create or replace function public.admin_update_order_progress(
  p_order_id uuid,
  p_work_status text default null,
  p_fulfillment_status text default null,
  p_delivery_url text default null,
  p_note text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_new_status text;
begin
  if not public.is_admin() then
    raise exception 'Hanya admin.' using errcode = '42501';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;

  -- Validasi transisi status
  if p_work_status is not null then
    if p_work_status not in ('waiting_payment', 'designing', 'developing', 'preview_review', 'revision', 'final_approved', 'in_production', 'quality_check', 'handoff', 'done') then
      raise exception 'Work status tidak valid.' using errcode = '22023';
    end if;
    update public.orders set work_status = p_work_status where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'work_status:' || v_order.work_status || '->' || p_work_status, v_note);
  end if;

  if p_fulfillment_status is not null then
    if p_fulfillment_status not in ('pending', 'processing', 'sent', 'failed') then
      raise exception 'Fulfillment status tidak valid.' using errcode = '22023';
    end if;
    update public.orders set fulfillment_status = p_fulfillment_status where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'fulfillment_status:' || v_order.fulfillment_status || '->' || p_fulfillment_status, v_note);
  end if;

  if p_delivery_url is not null then
    update public.orders set delivery_expires_at = now() + interval '30 days' where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'delivery_link:set', v_note);
    -- Queue notifikasi delivery
    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values
      (p_order_id, 'email', v_order.customer_email, 'delivery_link', jsonb_build_object('orderCode', v_order.order_code, 'deliveryUrl', p_delivery_url)),
      (p_order_id, 'whatsapp', v_order.customer_whatsapp, 'delivery_link', jsonb_build_object('orderCode', v_order.order_code, 'deliveryUrl', p_delivery_url));
  end if;

  -- Update status order keseluruhan
  select * into v_order from public.orders where id = p_order_id;
  v_new_status := case
    when v_order.payment_status <> 'verified' then 'pending'
    when v_order.work_status in ('waiting_payment') then 'pending'
    when v_order.work_status in ('designing', 'developing', 'preview_review', 'revision', 'in_production', 'quality_check') then 'processing'
    when v_order.work_status in ('handoff') and v_order.fulfillment_status = 'pending' then 'processing'
    when v_order.work_status = 'done' and v_order.fulfillment_status = 'sent' then 'completed'
    when v_order.status = 'cancelled' then 'cancelled'
    else v_order.status
  end;

  if v_new_status <> v_order.status then
    update public.orders set status = v_new_status where id = p_order_id;
    insert into public.order_events (order_id, actor_id, change, note)
    values (p_order_id, auth.uid(), 'order_status:' || v_order.status || '->' || v_new_status, v_note);
  end if;

  select * into v_order from public.orders where id = p_order_id;
  return to_jsonb(v_order);
end;
$$;

revoke execute on function public.admin_update_order_progress(uuid, text, text, text, text) from public;
grant execute on function public.admin_update_order_progress(uuid, text, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC Customer: Upload bukti pembayaran (service_role via Edge Function)
-- ---------------------------------------------------------------------------

create or replace function public.customer_upload_payment_proof(
  p_order_code text,
  p_access_token text,
  p_storage_path text,
  p_file_name text,
  p_content_type text,
  p_size_bytes bigint,
  p_kind text default 'product'
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_proof public.payment_proofs%rowtype;
begin
  select * into v_order from public.orders where order_code = p_order_code for update;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;
  if encode(digest(coalesce(p_access_token, ''), 'sha256'), 'hex') <> v_order.access_token_hash then
    raise exception 'Kode order atau token akses tidak cocok.' using errcode = '42501';
  end if;
  if v_order.payment_status not in ('unpaid', 'rejected') then
    raise exception 'Pembayaran sudah diverifikasi atau sedang ditinjau.' using errcode = '22023';
  end if;
  if p_kind not in ('product', 'shipping') then
    raise exception 'Jenis bukti tidak valid.' using errcode = '22023';
  end if;

  -- Validasi file
  if p_size_bytes > 5242880 then
    raise exception 'Ukuran file melebihi 5 MB.' using errcode = '22023';
  end if;
  if p_content_type not in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf') then
    raise exception 'Tipe file tidak didukung.' using errcode = '22023';
  end if;

  insert into public.payment_proofs (order_id, storage_path, file_name, content_type, size_bytes, kind, status)
  values (v_order.id, p_storage_path, p_file_name, p_content_type, p_size_bytes, p_kind, 'submitted')
  returning * into v_proof;

  update public.orders set payment_status = 'proof_submitted', status = 'review' where id = v_order.id;

  insert into public.order_events (order_id, actor_id, change, note)
  values (v_order.id, null, 'payment:proof_submitted', p_kind);

  insert into public.notification_outbox (order_id, channel, recipient, template, payload)
  values
    (v_order.id, 'email', v_order.customer_email, 'proof_received', jsonb_build_object('orderCode', v_order.order_code)),
    (v_order.id, 'whatsapp', v_order.customer_whatsapp, 'proof_received', jsonb_build_object('orderCode', v_order.order_code));

  return to_jsonb(v_proof);
end;
$$;

revoke execute on function public.customer_upload_payment_proof(text, text, text, text, text, bigint, text) from public;
grant execute on function public.customer_upload_payment_proof(text, text, text, text, text, bigint, text) to service_role;

-- ---------------------------------------------------------------------------
-- RPC Admin: Verifikasi bukti pembayaran (produk & ongkir)
-- ---------------------------------------------------------------------------

create or replace function public.admin_verify_payment_proof(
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
  if not found then raise exception 'Bukti tidak ditemukan.' using errcode = 'P0002'; end if;
  if v_proof.status <> 'submitted' then
    raise exception 'Bukti ini sudah pernah ditinjau.' using errcode = '22023';
  end if;

  select * into v_order from public.orders where id = v_proof.order_id for update;

  if p_decision = 'reject' then
    if v_note is null then
      raise exception 'Penolakan wajib disertai catatan untuk pelanggan.' using errcode = '22023';
    end if;
    update public.payment_proofs
      set status = 'rejected', review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
      where id = v_proof.id;

    if v_proof.kind = 'shipping' then
      update public.orders
        set shipping_payment_status = 'rejected', shipping_status = 'on_hold'
        where id = v_order.id;
      insert into public.order_events (order_id, actor_id, change, note)
      values (v_order.id, auth.uid(), 'shipping_payment:proof_submitted->rejected', v_note);
    else
      update public.orders
        set payment_status = 'rejected', status = 'pending', last_review_note = v_note
        where id = v_order.id;
      insert into public.order_events (order_id, actor_id, change, note)
      values (v_order.id, auth.uid(), 'payment:proof_submitted->rejected', v_note);
    end if;

    insert into public.notification_outbox (order_id, channel, recipient, template, payload)
    values
      (v_order.id, 'email', v_order.customer_email, 'payment_rejected', jsonb_build_object('orderCode', v_order.order_code, 'reviewNote', v_note, 'kind', v_proof.kind)),
      (v_order.id, 'whatsapp', v_order.customer_whatsapp, 'payment_rejected', jsonb_build_object('orderCode', v_order.order_code, 'reviewNote', v_note, 'kind', v_proof.kind));

  else
    update public.payment_proofs
      set status = 'approved', review_note = v_note, reviewed_by = auth.uid(), reviewed_at = now()
      where id = v_proof.id;

    if v_proof.kind = 'shipping' then
      update public.shipping_quotes set status = 'paid' where order_id = v_order.id and status = 'approved';
      update public.orders
        set shipping_payment_status = 'verified', shipping_status = 'processing', work_status = 'designing'
        where id = v_order.id;
      insert into public.order_events (order_id, actor_id, change, note)
      values (v_order.id, auth.uid(), 'shipping_payment:proof_submitted->verified', v_note);
    else
      update public.orders
        set payment_status = 'verified', status = 'paid', fulfillment_status = 'processing', last_review_note = null
        where id = v_order.id;
      insert into public.order_events (order_id, actor_id, change, note)
      values (v_order.id, auth.uid(), 'payment:proof_submitted->verified', v_note);

      -- Queue notifikasi delivery_link (akan dikirim saat admin set delivery URL)
      insert into public.notification_outbox (order_id, channel, recipient, template, payload)
      values (v_order.id, 'email', v_order.customer_email, 'delivery_link', jsonb_build_object('orderCode', v_order.order_code));
      insert into public.notification_outbox (order_id, channel, recipient, template, payload)
      values (v_order.id, 'whatsapp', v_order.customer_whatsapp, 'delivery_link', jsonb_build_object('orderCode', v_order.order_code));
    end if;
  end if;

  select * into v_order from public.orders where id = v_order.id;
  return to_jsonb(v_order);
end;
$$;

revoke execute on function public.admin_verify_payment_proof(uuid, text, text) from public;
grant execute on function public.admin_verify_payment_proof(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- RPC Customer: Track order via order_code + token (D-24)
-- ---------------------------------------------------------------------------

create or replace function public.customer_track_order(
  p_order_code text,
  p_access_token text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_detail public.order_details%rowtype;
  v_proofs jsonb;
  v_events jsonb;
  v_files jsonb;
begin
  select * into v_order from public.orders where order_code = p_order_code;
  if not found then raise exception 'Order tidak ditemukan.' using errcode = 'P0002'; end if;
  if encode(digest(coalesce(p_access_token, ''), 'sha256'), 'hex') <> v_order.access_token_hash then
    raise exception 'Kode order atau token akses tidak cocok.' using errcode = '42501';
  end if;

  select * into v_detail from public.order_details where order_id = v_order.id;

  select coalesce(jsonb_agg(to_jsonb(p) order by p.created_at desc), '[]'::jsonb) into v_proofs
  from public.payment_proofs p where p.order_id = v_order.id;

  select coalesce(jsonb_agg(
    jsonb_build_object('change', e.change, 'note', e.note, 'createdAt', e.created_at)
    order by e.created_at desc
  ), '[]'::jsonb) into v_events
  from public.order_events e where e.order_id = v_order.id;

  select coalesce(jsonb_agg(to_jsonb(f) order by f.created_at desc), '[]'::jsonb) into v_files
  from public.order_files f where f.order_id = v_order.id;

  return jsonb_build_object(
    'order', jsonb_build_object(
      'orderCode', v_order.order_code,
      'kind', v_order.order_kind,
      'product', v_order.product_snapshot,
      'customerName', v_order.customer_name,
      'customerEmail', v_order.customer_email,
      'customerWhatsApp', v_order.customer_whatsapp,
      'paymentMethod', v_order.payment_method,
      'instruction', v_order.instruction_snapshot,
      'totalAmount', v_order.total_amount,
      'currency', v_order.currency,
      'status', v_order.status,
      'paymentStatus', v_order.payment_status,
      'workStatus', v_order.work_status,
      'fulfillmentStatus', v_order.fulfillment_status,
      'shippingStatus', v_order.shipping_status,
      'shippingPaymentStatus', v_order.shipping_payment_status,
      'shippingAmount', v_order.shipping_amount,
      'estimatedCompletionAt', v_order.estimated_completion_at,
      'deliveryExpiresAt', v_order.delivery_expires_at,
      'createdAt', v_order.created_at
    ),
    'detail', to_jsonb(v_detail),
    'paymentProofs', v_proofs,
    'events', v_events,
    'files', v_files
  );
end;
$$;

revoke execute on function public.customer_track_order(text, text) from public;
grant execute on function public.customer_track_order(text, text) to service_role, anon, authenticated;

comment on table public.order_details is
  'Detail order generik per kategori: intake_snapshot (jawaban form dibekukan), estimate_snapshot, work_config (stages, preview, revisions).';
comment on function public.create_generic_order is
  'Pembuatan order katalog untuk 10 kategori (Alur A). Harga & estimasi server, token tamu, outbox notifikasi.';
comment on function public.customer_track_order is
  'Pelacakan order tamu (D-24): order_code + token hash. Mengembalikan status, bukti, event, file.';
