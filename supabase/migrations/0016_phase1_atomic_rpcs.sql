-- 0016: RPC transaksional Phase 1.
-- 1) submit_inquiry_atomic: inquiry + event awal + submission + answers dalam SATU transaksi
--    (pengganti rollback manual multi-langkah di Edge Function). Hanya service_role.
-- 2) publish_form_template_version: snapshot dibekukan dari baris relasional dalam satu transaksi.
-- 3) create_pricing_rule_atomic: nonaktifkan rule lama + rule baru + price_history dalam satu transaksi.

create or replace function public.submit_inquiry_atomic(
  p_product_id uuid,
  p_plan_id uuid,
  p_contact_name text,
  p_business_name text,
  p_email text,
  p_phone text,
  p_message text,
  p_form_template_version_id uuid,
  p_answers jsonb
)
returns table (inquiry_id uuid, reference_code text, submission_id uuid)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_reference text;
  v_inquiry_id uuid;
  v_submission_id uuid;
  v_attempt int := 0;
  v_answer jsonb;
begin
  -- reference_code unik: coba ulang maksimal 5 kali di dalam transaksi yang sama.
  loop
    v_attempt := v_attempt + 1;
    v_reference := 'INQ-' || to_char(now(), 'YYYYMMDD') || '-' ||
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
    begin
      insert into public.inquiries (
        reference_code, product_id, plan_id, contact_name, business_name,
        email, phone, message, status, assigned_to
      ) values (
        v_reference, p_product_id, p_plan_id, p_contact_name, p_business_name,
        p_email, p_phone, p_message, 'new', null
      )
      returning id into v_inquiry_id;
      exit;
    exception when unique_violation then
      if v_attempt >= 5 then raise; end if;
    end;
  end loop;

  insert into public.inquiry_events (inquiry_id, actor_id, old_status, new_status, note)
  values (v_inquiry_id, null, null, 'new', null);

  if p_form_template_version_id is not null then
    insert into public.form_submissions (form_template_version_id, product_id, inquiry_id, context)
    values (p_form_template_version_id, p_product_id, v_inquiry_id, 'inquiry')
    returning id into v_submission_id;

    if p_answers is not null and jsonb_typeof(p_answers) = 'array' then
      for v_answer in select value from jsonb_array_elements(p_answers) loop
        insert into public.form_answers (submission_id, field_key, field_type, value_text, value_number, value_json)
        values (
          v_submission_id,
          v_answer->>'field_key',
          v_answer->>'field_type',
          nullif(v_answer->>'value_text', ''),
          case when v_answer->>'value_number' is null then null else (v_answer->>'value_number')::numeric end,
          v_answer->'value_json'
        );
      end loop;
    end if;
  end if;

  return query select v_inquiry_id, v_reference, v_submission_id;
end;
$$;

revoke all on function public.submit_inquiry_atomic(uuid, uuid, text, text, text, text, text, uuid, jsonb) from public;
grant execute on function public.submit_inquiry_atomic(uuid, uuid, text, text, text, text, text, uuid, jsonb) to service_role;

create or replace function public.publish_form_template_version(p_version_id uuid)
returns public.form_template_versions
language plpgsql
security definer
set search_path = public
as $$
declare
  v_row public.form_template_versions;
  v_fields jsonb;
  v_conditions jsonb;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;

  select * into v_row from public.form_template_versions where id = p_version_id for update;
  if not found then raise exception 'form template version not found'; end if;
  if v_row.status <> 'draft' then raise exception 'only draft version can be published'; end if;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'key', f.field_key, 'label', f.label, 'type', f.field_type,
      'required', f.required, 'placeholder', f.placeholder, 'helpText', f.help_text,
      'options', f.options, 'minLength', f.validation->>'minLength',
      'maxLength', f.validation->>'maxLength',
      'minValue', f.validation->>'minValue', 'maxValue', f.validation->>'maxValue',
      'displayOrder', f.display_order
    ) order by f.display_order
  ), '[]'::jsonb)
  into v_fields
  from public.form_fields f
  where f.template_version_id = p_version_id and f.is_active;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'sourceFieldKey', c.source_field_key, 'operator', c.operator,
      'compareValue', c.compare_value, 'targetFieldKey', c.target_field_key,
      'logic', c.logic
    ) order by c.display_order
  ), '[]'::jsonb)
  into v_conditions
  from public.form_conditions c
  where c.template_version_id = p_version_id;

  update public.form_template_versions
  set snapshot = jsonb_build_object('fields', v_fields, 'conditions', v_conditions),
      status = 'published',
      published_at = now()
  where id = p_version_id
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.publish_form_template_version(uuid) from public;
grant execute on function public.publish_form_template_version(uuid) to authenticated;

create or replace function public.create_pricing_rule_atomic(
  p_product_id uuid,
  p_package_id uuid,
  p_model text,
  p_params jsonb,
  p_reason text
)
returns public.pricing_rules
language plpgsql
security definer
set search_path = public
as $$
declare
  v_previous public.pricing_rules;
  v_new public.pricing_rules;
  v_version int;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if (p_product_id is not null) = (p_package_id is not null) then
    raise exception 'exactly one of product_id/package_id is required';
  end if;

  select * into v_previous from public.pricing_rules
  where (p_product_id is not null and product_id = p_product_id)
     or (p_package_id is not null and package_id = p_package_id)
  order by version desc
  limit 1;

  v_version := coalesce(v_previous.version, 0) + 1;

  if v_previous.id is not null and v_previous.is_active then
    update public.pricing_rules set is_active = false, valid_to = now() where id = v_previous.id;
  end if;

  insert into public.pricing_rules (product_id, package_id, model, params, version, is_active, valid_from)
  values (p_product_id, p_package_id, p_model, coalesce(p_params, '{}'::jsonb), v_version, true, now())
  returning * into v_new;

  insert into public.price_history (product_id, package_id, previous_rule, new_rule, reason, actor)
  values (
    p_product_id, p_package_id,
    case when v_previous.id is null then null else to_jsonb(v_previous) end,
    to_jsonb(v_new),
    p_reason,
    auth.uid()
  );

  return v_new;
end;
$$;

revoke all on function public.create_pricing_rule_atomic(uuid, uuid, text, jsonb, text) from public;
grant execute on function public.create_pricing_rule_atomic(uuid, uuid, text, jsonb, text) to authenticated;
