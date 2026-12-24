-- Row Level Security and explicit grants.
-- Visitors can read published catalogue data and nothing else. Every visitor write goes
-- through the validated functions in the next migration. Administrators work through RLS.

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role in ('owner', 'admin'));
$$;
create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = (select auth.uid()) and role = 'owner');
$$;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
alter default privileges in schema private revoke execute on functions from public;
grant execute on function private.is_admin(), private.is_owner() to anon, authenticated;

revoke all on all tables in schema public from anon, authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;

  -- full control for administrators
  foreach t in array array['categories','products','product_images','product_variants','discount_codes',
    'payment_methods','homepage_sections','instagram_posts','content_pages','store_settings',
    'newsletter_subscribers','contact_messages','order_notes'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "admins insert" on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy "admins update" on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy "admins delete" on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;

  -- admin-only reads
  foreach t in array array['discount_codes','newsletter_subscribers','contact_messages','order_notes',
    'orders','order_items','payments','customers','order_status_history','profiles'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy "admins read" on public.%I for select to authenticated using ((select private.is_admin()))', t);
  end loop;

  -- public content
  foreach t in array array['homepage_sections','instagram_posts','content_pages','store_settings'] loop
    execute format('grant select on public.%I to anon', t);
    execute format('create policy "anyone reads" on public.%I for select to anon, authenticated using (true)', t);
  end loop;
end $$;

grant select on public.categories, public.products, public.product_images, public.product_variants,
  public.payment_methods to anon;
create policy "visible categories" on public.categories for select to anon, authenticated
  using (is_visible or (select private.is_admin()));
create policy "published products" on public.products for select to anon, authenticated
  using (is_published or (select private.is_admin()));
create policy "images of published products" on public.product_images for select to anon, authenticated
  using ((select private.is_admin()) or exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy "variants of published products" on public.product_variants for select to anon, authenticated
  using ((select private.is_admin()) or exists (select 1 from public.products p where p.id = product_id and p.is_published));
create policy "enabled payment methods" on public.payment_methods for select to anon, authenticated
  using (is_enabled or (select private.is_admin()));

-- Orders: administrators may change only the status, and payments only their status.
-- Prices, items and customer details on a placed order cannot be edited by anyone through the API.
grant update (status) on public.orders to authenticated;
create policy "admins update status" on public.orders for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
grant update (status) on public.payments to authenticated;
create policy "admins update payment" on public.payments for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- admin_invites has RLS on and no policies: it is reachable only through functions.
