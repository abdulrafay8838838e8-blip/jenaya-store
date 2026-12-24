-- Finishes the live database in one paste: Supabase, SQL Editor, New query, paste all of this, Run.
-- It holds migrations 3 (functions) and 4 (storage), then makes a one-time owner setup code.
-- It deletes no data, and it is safe to run again: each run makes a fresh code and cancels unused owner codes.
-- Supabase warns about "destructive operations" because functions here contain the word delete
-- and because old copies of the rules are replaced. Generated from supabase/migrations; do not edit.

begin;

-- Business logic. Everything a visitor can do runs through these validated functions, so
-- prices, stock and discounts are always decided by the database and never by the browser.

create or replace function private.normalize_phone(p text) returns text
language plpgsql immutable set search_path = '' as $$
declare d text := regexp_replace(coalesce(p, ''), '[^0-9+]', '', 'g');
begin
  d := regexp_replace(d, '^00', '+');
  if d ~ '^0?3[0-9]{9}$' then return '+92' || right(d, 10); end if;
  if d ~ '^\+?92[0-9]{9,10}$' then return '+' || ltrim(d, '+'); end if;
  if d ~ '^0[0-9]{9,10}$' then return '+92' || substr(d, 2); end if;
  if d ~ '^\+[1-9][0-9]{7,14}$' then return d; end if;
  return null;
end $$;

-- ---------------------------------------------------------------- pricing
create or replace function private.price_cart(p_items jsonb, p_code text, p_lock boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_item jsonb; v_product public.products; v_variant public.product_variants;
  v_settings public.store_settings; v_discount public.discount_codes;
  v_qty int; v_need int; v_available int; v_unit bigint; v_state text; v_label text; v_image text;
  v_lines jsonb := '[]'; v_ok boolean := true;
  v_subtotal bigint := 0; v_off bigint := 0; v_ship bigint := 0;
  v_code text := nullif(upper(trim(coalesce(p_code, ''))), '');
  v_code_state text; v_code_id uuid;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'EMPTY_CART';
  end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'CART_TOO_LARGE'; end if;

  if p_lock then
    -- lock in a stable order so two simultaneous checkouts cannot deadlock or oversell
    perform 1 from public.products
      where id in (select (i ->> 'product_id')::uuid from jsonb_array_elements(p_items) i)
      order by id for update;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item ->> 'quantity')::int;
    if v_qty is null or v_qty < 1 or v_qty > 50 then raise exception 'BAD_QUANTITY'; end if;
    v_product := null; v_variant := null; v_label := null; v_unit := null; v_available := 0; v_image := null;
    select * into v_product from public.products
      where id = (v_item ->> 'product_id')::uuid and is_published;

    if v_product.id is null or v_product.price_paisa = 0 then
      v_state := 'unavailable';
    else
      if exists (select 1 from public.product_variants where product_id = v_product.id and is_active) then
        select * into v_variant from public.product_variants
          where id = (v_item ->> 'variant_id')::uuid and product_id = v_product.id and is_active;
        v_state := case when v_variant.id is null then 'choose_option' else 'ok' end;
        v_available := coalesce(v_variant.stock, 0);
        v_label := nullif(concat_ws(', ', v_variant.color_name, v_variant.size), '');
        v_unit := coalesce(v_variant.price_paisa, v_product.effective_price_paisa);
      else
        v_state := 'ok';
        v_available := v_product.stock;
        v_unit := v_product.effective_price_paisa;
      end if;
      -- the same piece may appear on several lines with different custom notes
      select sum((i ->> 'quantity')::int) into v_need from jsonb_array_elements(p_items) i
        where (i ->> 'product_id')::uuid = v_product.id
          and (i ->> 'variant_id')::uuid is not distinct from (v_item ->> 'variant_id')::uuid;
      if v_product.is_sold_out then v_available := 0; end if;
      if v_state = 'ok' and v_available = 0 then v_state := 'sold_out';
      elsif v_state = 'ok' and v_need > v_available then v_state := 'insufficient_stock'; end if;
      select storage_path into v_image from public.product_images
        where product_id = v_product.id order by is_primary desc, sort_order limit 1;
    end if;

    if v_state = 'ok' then v_subtotal := v_subtotal + v_unit * v_qty; else v_ok := false; end if;
    v_lines := v_lines || jsonb_build_object(
      'product_id', v_item ->> 'product_id', 'variant_id', v_variant.id,
      'name', v_product.name, 'slug', v_product.slug, 'variant_label', v_label, 'image_path', v_image,
      'unit_price_paisa', v_unit, 'quantity', v_qty, 'available', v_available, 'state', v_state,
      'customization', case when v_product.allows_customization
        then left(coalesce(v_item ->> 'customization', ''), 500) else '' end);
  end loop;

  if v_code is not null then
    if p_lock then select * into v_discount from public.discount_codes where code = v_code for update;
    else select * into v_discount from public.discount_codes where code = v_code; end if;
    v_code_state := case
      when v_discount.id is null or not v_discount.is_active then 'not_found'
      when v_discount.expires_at is not null and v_discount.expires_at <= now() then 'expired'
      when v_discount.usage_limit is not null and v_discount.used_count >= v_discount.usage_limit then 'used_up'
      when v_subtotal < v_discount.min_order_paisa then 'min_order'
      else 'applied' end;
    if v_code_state = 'applied' then
      v_code_id := v_discount.id;
      v_off := case v_discount.kind
        when 'percentage' then (v_subtotal * v_discount.value / 100) / 100 * 100  -- whole rupees
        else least(v_discount.value, v_subtotal) end;
    end if;
  end if;

  select * into v_settings from public.store_settings limit 1;
  if v_subtotal > 0 and (v_settings.free_shipping_threshold_paisa is null
      or v_subtotal - v_off < v_settings.free_shipping_threshold_paisa) then
    v_ship := coalesce(v_settings.shipping_paisa, 0);
  end if;

  return jsonb_build_object(
    'lines', v_lines, 'can_checkout', v_ok,
    'subtotal_paisa', v_subtotal, 'discount_paisa', v_off, 'shipping_paisa', v_ship,
    'total_paisa', v_subtotal - v_off + v_ship,
    'free_shipping_threshold_paisa', v_settings.free_shipping_threshold_paisa,
    'discount', case when v_code is null then null else jsonb_build_object(
      'id', v_code_id, 'code', v_code, 'state', v_code_state,
      'min_order_paisa', case when v_code_state = 'min_order' then v_discount.min_order_paisa end) end);
end $$;

create or replace function public.quote_cart(p_items jsonb, p_code text default null) returns jsonb
language sql security definer set search_path = '' as $$
  select private.price_cart(p_items, p_code, false) #- '{discount,id}';
$$;

-- ---------------------------------------------------------------- placing an order
create or replace function public.place_order(p_order jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_key uuid := (p_order ->> 'idempotency_key')::uuid;
  v_name text := trim(coalesce(p_order ->> 'full_name', ''));
  v_email text := lower(trim(coalesce(p_order ->> 'email', '')));
  v_phone text := private.normalize_phone(p_order ->> 'phone');
  v_address text := trim(coalesce(p_order ->> 'address', ''));
  v_city text := trim(coalesce(p_order ->> 'city', ''));
  v_postal text := nullif(trim(coalesce(p_order ->> 'postal_code', '')), '');
  v_method public.payment_methods; v_quote jsonb; v_line jsonb;
  v_order public.orders; v_customer uuid; v_number text; v_abc text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
begin
  if v_key is null then raise exception 'BAD_REQUEST'; end if;
  -- one checkout attempt, one order: a double click or a retry returns the first order
  perform pg_advisory_xact_lock(hashtextextended(v_key::text, 0));
  select * into v_order from public.orders where idempotency_key = v_key;
  if found then
    return jsonb_build_object('order_number', v_order.order_number, 'access_token', v_order.access_token, 'duplicate', true);
  end if;

  if char_length(v_name) not between 2 and 100 then raise exception 'BAD_NAME'; end if;
  if v_phone is null then raise exception 'BAD_PHONE'; end if;
  if char_length(v_email) > 200 or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'BAD_EMAIL'; end if;
  if char_length(v_address) not between 8 and 400 then raise exception 'BAD_ADDRESS'; end if;
  if char_length(v_city) not between 2 and 80 then raise exception 'BAD_CITY'; end if;
  if char_length(v_postal) > 12 then raise exception 'BAD_POSTAL'; end if;

  if (select count(*) from public.orders where phone = v_phone and created_at > now() - interval '1 hour') >= 6 then
    raise exception 'TOO_MANY_ORDERS';
  end if;
  select * into v_method from public.payment_methods where id = p_order ->> 'payment_method' and is_enabled;
  if not found then raise exception 'BAD_PAYMENT_METHOD'; end if;

  v_quote := private.price_cart(p_order -> 'items', p_order ->> 'discount_code', true);
  if not (v_quote ->> 'can_checkout')::boolean then
    raise exception 'CART_CHANGED' using detail = 'stock';
  end if;
  if v_quote -> 'discount' <> 'null'::jsonb and v_quote #>> '{discount,state}' <> 'applied' then
    raise exception 'DISCOUNT_INVALID' using detail = v_quote #>> '{discount,state}';
  end if;
  -- never charge an amount the customer did not see
  if (v_quote ->> 'total_paisa')::bigint is distinct from (p_order ->> 'expected_total_paisa')::bigint then
    raise exception 'CART_CHANGED' using detail = 'price';
  end if;

  insert into public.customers as c (full_name, phone, email, address, city, postal_code)
  values (v_name, v_phone, v_email, v_address, v_city, v_postal)
  on conflict (phone) do update set full_name = excluded.full_name, email = excluded.email,
    address = excluded.address, city = excluded.city, postal_code = excluded.postal_code
  returning c.id into v_customer;

  loop
    select 'JEN-' || string_agg(substr(v_abc, 1 + (get_byte(extensions.gen_random_bytes(1), 0) % 31), 1), '')
      into v_number from generate_series(1, 7);
    exit when not exists (select 1 from public.orders where order_number = v_number);
  end loop;

  insert into public.orders (order_number, idempotency_key, customer_id, customer_name, phone, email, address,
    city, postal_code, customer_notes, subtotal_paisa, discount_paisa, shipping_paisa, total_paisa,
    discount_code_id, discount_code)
  values (v_number, v_key, v_customer, v_name, v_phone, v_email, v_address, v_city, v_postal,
    left(trim(coalesce(p_order ->> 'notes', '')), 1000),
    (v_quote ->> 'subtotal_paisa')::bigint, (v_quote ->> 'discount_paisa')::bigint,
    (v_quote ->> 'shipping_paisa')::bigint, (v_quote ->> 'total_paisa')::bigint,
    (v_quote #>> '{discount,id}')::uuid, v_quote #>> '{discount,code}')
  returning * into v_order;

  for v_line in select * from jsonb_array_elements(v_quote -> 'lines') loop
    insert into public.order_items (order_id, product_id, variant_id, product_name, variant_label, image_path,
      customization, unit_price_paisa, quantity)
    values (v_order.id, (v_line ->> 'product_id')::uuid, (v_line ->> 'variant_id')::uuid, v_line ->> 'name',
      v_line ->> 'variant_label', v_line ->> 'image_path', v_line ->> 'customization',
      (v_line ->> 'unit_price_paisa')::bigint, (v_line ->> 'quantity')::int);
  end loop;
  perform private.move_stock(v_order.id, -1);

  if v_order.discount_code_id is not null then
    update public.discount_codes set used_count = used_count + 1 where id = v_order.discount_code_id;
  end if;
  insert into public.payments (order_id, method_id, amount_paisa) values (v_order.id, v_method.id, v_order.total_paisa);

  return jsonb_build_object('order_number', v_order.order_number, 'access_token', v_order.access_token, 'duplicate', false);
end $$;

-- p_direction -1 takes stock for an order, +1 puts it back
create or replace function private.move_stock(p_order uuid, p_direction int) returns void
language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in select product_id, variant_id, sum(quantity)::int q from public.order_items
           where order_id = p_order and product_id is not null group by 1, 2 order by 1, 2 loop
    if r.variant_id is not null then
      update public.product_variants set stock = stock + p_direction * r.q where id = r.variant_id;
    elsif not exists (select 1 from public.product_variants where product_id = r.product_id) then
      update public.products set stock = stock + p_direction * r.q where id = r.product_id;
    end if;
  end loop;
exception when check_violation then
  raise exception 'NOT_ENOUGH_STOCK';
end $$;

-- ---------------------------------------------------------------- history, restocking
create or replace function private.on_order_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_status_history (order_id, kind, to_status) values (new.id, 'order', new.status);
  elsif new.status is distinct from old.status then
    insert into public.order_status_history (order_id, kind, from_status, to_status, changed_by)
      values (new.id, 'order', old.status, new.status, auth.uid());
    if new.status = 'cancelled' then
      perform private.move_stock(new.id, 1);
      update public.discount_codes set used_count = greatest(used_count - 1, 0) where id = new.discount_code_id;
    elsif old.status = 'cancelled' then
      perform private.move_stock(new.id, -1);
      update public.discount_codes set used_count = used_count + 1 where id = new.discount_code_id;
    end if;
  end if;
  return null;
end $$;
drop trigger if exists orders_status on public.orders;
create trigger orders_status after insert or update of status on public.orders
  for each row execute function private.on_order_status();

create or replace function private.on_payment_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.order_status_history (order_id, kind, from_status, to_status, changed_by)
      values (new.order_id, 'payment', old.status, new.status, auth.uid());
    -- only a signed-in administrator can reach 'verified' (column grants and RLS), so record who did
    if new.status = 'verified' then new.verified_at := now(); new.verified_by := auth.uid();
    else new.verified_at := null; new.verified_by := null; end if;
  end if;
  return new;
end $$;
drop trigger if exists payments_status on public.payments;
create trigger payments_status before update of status on public.payments
  for each row execute function private.on_payment_status();

-- ---------------------------------------------------------------- customer's view of an order
create or replace function private.order_view(p_id uuid, p_full boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'order_number', o.order_number, 'status', o.status, 'created_at', o.created_at,
    'subtotal_paisa', o.subtotal_paisa, 'discount_paisa', o.discount_paisa, 'shipping_paisa', o.shipping_paisa,
    'total_paisa', o.total_paisa, 'discount_code', o.discount_code,
    'first_name', split_part(o.customer_name, ' ', 1),
    'payment', jsonb_build_object('method', m.id, 'name', m.name, 'is_manual', m.is_manual, 'status', p.status,
      'instructions', m.instructions, 'account_title', m.account_title, 'account_number', m.account_number),
    'items', (select jsonb_agg(jsonb_build_object('name', i.product_name, 'variant_label', i.variant_label,
      'image_path', i.image_path, 'quantity', i.quantity, 'line_total_paisa', i.line_total_paisa,
      'customization', i.customization) order by i.product_name) from public.order_items i where i.order_id = o.id),
    'history', (select jsonb_agg(jsonb_build_object('status', h.to_status, 'at', h.created_at) order by h.id)
      from public.order_status_history h where h.order_id = o.id and h.kind = 'order'),
    'delivery', case when p_full then jsonb_build_object('name', o.customer_name, 'phone', o.phone, 'email', o.email,
      'address', o.address, 'city', o.city, 'postal_code', o.postal_code) end)
  from public.orders o join public.payments p on p.order_id = o.id join public.payment_methods m on m.id = p.method_id
  where o.id = p_id;
$$;

create or replace function public.get_order(p_number text, p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.order_view(id, true) from public.orders where order_number = upper(trim(p_number)) and access_token = p_token;
$$;

-- Tracking needs both the order number and the phone number used at checkout.
create or replace function public.track_order(p_number text, p_phone text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select private.order_view(o.id, false) || jsonb_build_object('access_token', o.access_token)
  from public.orders o
  where o.order_number = upper(trim(p_number)) and o.phone = private.normalize_phone(p_phone);
$$;

-- ---------------------------------------------------------------- payment proof
create or replace function public.submit_payment_proof(p_number text, p_token uuid, p_reference text, p_path text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_order public.orders; v_payment public.payments;
begin
  select * into v_order from public.orders where order_number = p_number and access_token = p_token;
  if not found then raise exception 'ORDER_NOT_FOUND'; end if;
  select p.* into v_payment from public.payments p join public.payment_methods m on m.id = p.method_id and m.is_manual
    where p.order_id = v_order.id for update of p;
  if not found or v_order.status = 'cancelled' then raise exception 'PROOF_NOT_NEEDED'; end if;
  if v_payment.status in ('verified', 'refunded') then raise exception 'ALREADY_VERIFIED'; end if;
  if p_path is null or split_part(p_path, '/', 1) <> p_token::text
     or not exists (select 1 from storage.objects where bucket_id = 'payment-proofs' and name = p_path) then
    raise exception 'PROOF_MISSING';
  end if;
  -- the customer can only ever reach 'submitted'; an administrator decides 'verified'
  update public.payments set status = 'submitted', proof_path = p_path, submitted_at = now(),
    reference = nullif(left(trim(coalesce(p_reference, '')), 100), '') where id = v_payment.id;
end $$;

create or replace function private.can_upload_proof(p_name text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.orders o join public.payments p on p.order_id = o.id
      join public.payment_methods m on m.id = p.method_id
    where o.access_token::text = split_part(p_name, '/', 1) and m.is_manual and o.status <> 'cancelled'
      and p.status not in ('verified', 'refunded'))
  and (select count(*) from storage.objects
       where bucket_id = 'payment-proofs' and name like split_part(p_name, '/', 1) || '/%') < 5;
$$;

-- ---------------------------------------------------------------- newsletter, contact
create or replace function public.subscribe_newsletter(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := lower(trim(coalesce(p_email, '')));
begin
  if char_length(v) > 200 or v !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'BAD_EMAIL'; end if;
  insert into public.newsletter_subscribers (email) values (v) on conflict do nothing;
end $$;

create or replace function public.send_contact_message(p_name text, p_email text, p_phone text, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
declare v text := lower(trim(coalesce(p_email, '')));
begin
  if char_length(v) > 200 or v !~ '^[^@\s]+@[^@\s]+\.[^@\s]{2,}$' then raise exception 'BAD_EMAIL'; end if;
  if char_length(trim(coalesce(p_name, ''))) not between 2 and 100 then raise exception 'BAD_NAME'; end if;
  if char_length(trim(coalesce(p_message, ''))) not between 5 and 3000 then raise exception 'BAD_MESSAGE'; end if;
  if (select count(*) from public.contact_messages where email = v and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'TOO_MANY_MESSAGES';
  end if;
  insert into public.contact_messages (name, email, phone, message)
    values (trim(p_name), v, left(trim(coalesce(p_phone, '')), 30), trim(p_message));
end $$;

-- ---------------------------------------------------------------- administrators
-- An account only becomes an administrator with an unused, unexpired invite code.
create or replace function public.accept_admin_invite(p_email text, p_password text, p_code text, p_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_invite public.admin_invites; v_user record;
begin
  select * into v_invite from public.admin_invites
    where code_hash = encode(sha256(convert_to(trim(coalesce(p_code, '')), 'utf8')), 'hex')
      and used_at is null and expires_at > now() for update;
  if not found then raise exception 'INVITE_INVALID'; end if;
  select id, email into v_user from auth.users
    where lower(email) = lower(trim(p_email)) and encrypted_password = extensions.crypt(p_password, encrypted_password);
  if not found then raise exception 'LOGIN_INVALID'; end if;
  -- the invite code already proves who this is, so no separate confirmation email is needed
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = v_user.id;
  insert into public.profiles (id, email, full_name, role) values (v_user.id, v_user.email, nullif(trim(p_name), ''), v_invite.role)
    on conflict (id) do update set role = excluded.role;
  update public.admin_invites set used_at = now(), used_by = v_user.id where id = v_invite.id;
end $$;

create or replace function public.check_admin_invite(p_code text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_invites
    where code_hash = encode(sha256(convert_to(trim(coalesce(p_code, '')), 'utf8')), 'hex')
      and used_at is null and expires_at > now());
$$;

create or replace function public.create_admin_invite(p_label text) returns text
language plpgsql security definer set search_path = '' as $$
declare v_code text := encode(extensions.gen_random_bytes(16), 'hex');
begin
  if not private.is_owner() then raise exception 'NOT_ALLOWED'; end if;
  insert into public.admin_invites (code_hash, label, expires_at, created_by)
    values (encode(sha256(convert_to(v_code, 'utf8')), 'hex'), trim(p_label), now() + interval '7 days', auth.uid());
  return v_code;
end $$;

create or replace function public.remove_admin(p_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() or p_id = auth.uid() then raise exception 'NOT_ALLOWED'; end if;
  delete from public.profiles where id = p_id;
end $$;

-- ---------------------------------------------------------------- saving a product
-- One transaction for the product, its pictures and its options, so a save can never half-apply.
-- Runs with the caller's own rights: Row Level Security still decides whether they may write.
-- Stock is applied as a change against the number the administrator was looking at, so an order
-- that arrives while the form is open is not overwritten.
create or replace function public.save_product(p jsonb) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := (p ->> 'id')::uuid; v_img jsonb; v_var jsonb; v_n int := 0; v_removed text[]; v_keep uuid[];
begin
  if not private.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  if v_id is null then
    insert into public.products (name, slug) values (p ->> 'name', p ->> 'slug') returning id into v_id;
  end if;
  update public.products set
    name = p ->> 'name', slug = p ->> 'slug', category_id = (p ->> 'category_id')::uuid,
    short_description = coalesce(p ->> 'short_description', ''), description = coalesce(p ->> 'description', ''),
    price_paisa = (p ->> 'price_paisa')::bigint, sale_price_paisa = (p ->> 'sale_price_paisa')::bigint,
    sku = p ->> 'sku', tags = array(select jsonb_array_elements_text(p -> 'tags')),
    allows_customization = (p ->> 'allows_customization')::boolean, customization_prompt = coalesce(p ->> 'customization_prompt', ''),
    production_time = coalesce(p ->> 'production_time', ''), is_featured = (p ->> 'is_featured')::boolean,
    is_published = (p ->> 'is_published')::boolean, is_sold_out = (p ->> 'is_sold_out')::boolean
  where id = v_id;
  if not found then raise exception 'PRODUCT_NOT_FOUND'; end if;

  -- pictures
  select coalesce(array_agg((i ->> 'id')::uuid) filter (where i ->> 'id' is not null), '{}') into v_keep from jsonb_array_elements(p -> 'images') i;
  with gone as (delete from public.product_images where product_id = v_id and id <> all (v_keep) returning storage_path)
    select coalesce(array_agg(storage_path), '{}') into v_removed from gone;
  update public.product_images set is_primary = false where product_id = v_id and is_primary;
  for v_img in select * from jsonb_array_elements(p -> 'images') loop
    v_n := v_n + 1;
    if v_img ->> 'id' is not null then
      update public.product_images set sort_order = v_n, alt = coalesce(v_img ->> 'alt', ''), is_primary = (v_img ->> 'is_primary')::boolean
        where id = (v_img ->> 'id')::uuid and product_id = v_id;
    else
      insert into public.product_images (product_id, storage_path, alt, sort_order, is_primary, is_cutout)
        values (v_id, v_img ->> 'storage_path', coalesce(v_img ->> 'alt', ''), v_n, (v_img ->> 'is_primary')::boolean,
          coalesce((v_img ->> 'is_cutout')::boolean, false));
    end if;
  end loop;

  -- options
  select coalesce(array_agg((i ->> 'id')::uuid) filter (where i ->> 'id' is not null), '{}') into v_keep from jsonb_array_elements(p -> 'variants') i;
  delete from public.product_variants where product_id = v_id and id <> all (v_keep);
  v_n := 0;
  for v_var in select * from jsonb_array_elements(p -> 'variants') loop
    v_n := v_n + 1;
    if v_var ->> 'id' is not null then
      update public.product_variants set color_name = v_var ->> 'color_name', color_hex = v_var ->> 'color_hex', size = v_var ->> 'size',
        price_paisa = (v_var ->> 'price_paisa')::bigint, sort_order = v_n, is_active = (v_var ->> 'is_active')::boolean,
        stock = greatest(0, stock + (v_var ->> 'stock')::int - (v_var ->> 'stock_was')::int)
        where id = (v_var ->> 'id')::uuid and product_id = v_id;
    else
      insert into public.product_variants (product_id, color_name, color_hex, size, price_paisa, stock, sort_order, is_active)
        values (v_id, v_var ->> 'color_name', v_var ->> 'color_hex', v_var ->> 'size', (v_var ->> 'price_paisa')::bigint,
          (v_var ->> 'stock')::int, v_n, (v_var ->> 'is_active')::boolean);
    end if;
  end loop;
  if v_n = 0 then
    update public.products set stock = greatest(0, stock + (p ->> 'stock')::int - coalesce((p ->> 'stock_was')::int, 0)) where id = v_id;
  end if;
  return jsonb_build_object('id', v_id, 'removed_paths', to_jsonb(v_removed));
end $$;

-- ---------------------------------------------------------------- reports
create or replace function public.admin_dashboard(p_days int default 30) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare v_low int; v_days int := least(greatest(p_days, 7), 365);
begin
  if not private.is_admin() then raise exception 'NOT_ALLOWED'; end if;
  select low_stock_threshold into v_low from public.store_settings;
  return jsonb_build_object(
    'products', (select count(*) from public.products),
    'published', (select count(*) from public.products where is_published),
    'orders', (select count(*) from public.orders),
    'pending', (select count(*) from public.orders where status = 'pending'),
    'completed', (select count(*) from public.orders where status = 'delivered'),
    'to_verify', (select count(*) from public.payments where status = 'submitted'),
    'unread', (select count(*) from public.contact_messages where not is_read),
    'revenue_paisa', (select coalesce(sum(p.amount_paisa), 0) from public.payments p
      join public.orders o on o.id = p.order_id where p.status = 'verified' and o.status <> 'cancelled'),
    'unpaid_paisa', (select coalesce(sum(p.amount_paisa), 0) from public.payments p
      join public.orders o on o.id = p.order_id where p.status in ('pending', 'submitted', 'rejected') and o.status <> 'cancelled'),
    'sales', (select jsonb_agg(jsonb_build_object('day', d.day, 'orders', coalesce(s.n, 0), 'total_paisa', coalesce(s.t, 0)) order by d.day)
      from (select generate_series((now() at time zone 'Asia/Karachi')::date - (v_days - 1), (now() at time zone 'Asia/Karachi')::date, interval '1 day')::date as day) d
      left join (select (created_at at time zone 'Asia/Karachi')::date as day, count(*) n, sum(total_paisa) t
        from public.orders where status <> 'cancelled' group by 1) s using (day)),
    'best_sellers', (select coalesce(jsonb_agg(b), '[]') from (
      select i.product_id, i.product_name as name, sum(i.quantity)::int as sold, sum(i.line_total_paisa)::bigint as total_paisa
      from public.order_items i join public.orders o on o.id = i.order_id and o.status <> 'cancelled'
      group by 1, 2 order by 3 desc, 4 desc limit 5) b),
    'low_stock', (select coalesce(jsonb_agg(l), '[]') from (
      select id, name, stock from public.products where is_published and price_paisa > 0 and stock <= v_low order by stock, name limit 8) l));
end $$;

create or replace view public.customer_summaries with (security_invoker = true) as
  select c.id, c.full_name, c.phone, c.email, c.city, c.address, c.postal_code, c.created_at,
    count(o.id) filter (where o.status <> 'cancelled')::int as order_count,
    coalesce(sum(o.total_paisa) filter (where o.status <> 'cancelled'), 0)::bigint as spent_paisa,
    max(o.created_at) as last_order_at
  from public.customers c left join public.orders o on o.customer_id = c.id group by c.id;
revoke all on public.customer_summaries from anon, authenticated;
grant select on public.customer_summaries to authenticated;

-- ---------------------------------------------------------------- who may call what
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.is_admin(), private.is_owner(), private.can_upload_proof(text) to anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant execute on function public.quote_cart(jsonb, text), public.place_order(jsonb), public.get_order(text, uuid),
  public.track_order(text, text), public.submit_payment_proof(text, uuid, text, text),
  public.subscribe_newsletter(text), public.send_contact_message(text, text, text, text),
  public.accept_admin_invite(text, text, text, text), public.check_admin_invite(text) to anon, authenticated;
grant execute on function public.create_admin_invite(text), public.remove_admin(uuid),
  public.save_product(jsonb), public.admin_dashboard(int) to authenticated;

-- media: public pictures, written only by administrators.
-- payment-proofs: private. A customer can add a file only inside the folder named after their own
-- order's secret token; only administrators can open the files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "admins add media" on storage.objects;
create policy "admins add media" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (select private.is_admin()));
drop policy if exists "admins change media" on storage.objects;
create policy "admins change media" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (select private.is_admin())) with check (bucket_id = 'media' and (select private.is_admin()));
drop policy if exists "admins remove media" on storage.objects;
create policy "admins remove media" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (select private.is_admin()));
drop policy if exists "admins read files" on storage.objects;
create policy "admins read files" on storage.objects for select to authenticated
  using (bucket_id in ('media', 'payment-proofs') and (select private.is_admin()));
drop policy if exists "customers add proof for own order" on storage.objects;
create policy "customers add proof for own order" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'payment-proofs' and private.can_upload_proof(name));

-- ---------------------------------------------------------------- owner setup code
update public.admin_invites set expires_at = now() where role = 'owner' and used_at is null and expires_at > now();
create temporary table if not exists new_owner_code (code text);
truncate new_owner_code;
insert into new_owner_code values (encode(extensions.gen_random_bytes(16), 'hex'));
insert into public.admin_invites (code_hash, label, role, expires_at)
  select encode(sha256(convert_to(code, 'utf8')), 'hex'), 'Shop owner', 'owner', now() + interval '7 days' from new_owner_code;

commit;

-- Copy this code. It is shown only once, works once, and expires in 7 days.
select code as "owner setup code, enter it at /admin/setup" from new_owner_code;
