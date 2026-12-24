-- Jenaya store: core schema.
-- Money is always stored as integer paisa (1 rupee = 100 paisa). No floats anywhere.

create schema if not exists private;

-- ---------------------------------------------------------------- helpers
create or replace function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

-- ---------------------------------------------------------------- people
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text,
  role text not null default 'admin' check (role in ('owner', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.admin_invites (
  id uuid primary key default gen_random_uuid(),
  code_hash text not null unique,
  label text not null check (char_length(label) between 1 and 120),
  role text not null default 'admin' check (role in ('owner', 'admin')),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index admin_invites_used_by_idx on public.admin_invites (used_by);
create index admin_invites_created_by_idx on public.admin_invites (created_by);

-- ---------------------------------------------------------------- catalogue
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  image_path text,
  sort_order int not null default 0,
  is_visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid references public.categories (id) on delete set null,
  name text not null check (char_length(name) between 1 and 140),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_description text not null default '' check (char_length(short_description) <= 300),
  description text not null default '',
  -- 0 means "ask for price": the piece can be shown but not bought
  price_paisa bigint not null default 0 check (price_paisa >= 0),
  sale_price_paisa bigint check (sale_price_paisa > 0),
  effective_price_paisa bigint generated always as (nullif(coalesce(sale_price_paisa, price_paisa), 0)) stored,
  -- For products with variants this is kept equal to the sum of active variant stock.
  stock int not null default 0 check (stock >= 0),
  sku text unique,
  tags text[] not null default '{}',
  allows_customization boolean not null default false,
  customization_prompt text not null default '',
  production_time text not null default '',
  is_featured boolean not null default false,
  is_published boolean not null default false,
  is_sold_out boolean not null default false,
  is_available boolean generated always as (stock > 0 and not is_sold_out and price_paisa > 0) stored,
  search_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sale_below_price check (sale_price_paisa is null or sale_price_paisa < price_paisa)
);
create index products_category_idx on public.products (category_id);
create index products_published_new_idx on public.products (created_at desc) where is_published;
create index products_published_price_idx on public.products (effective_price_paisa) where is_published;
create index products_featured_idx on public.products (created_at desc) where is_published and is_featured;

create or replace function private.product_search_text() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.search_text := lower(concat_ws(' ', new.name, new.short_description,
    array_to_string(new.tags, ' '),
    (select c.name from public.categories c where c.id = new.category_id)));
  return new;
end $$;
create trigger products_search before insert or update on public.products
  for each row execute function private.product_search_text();

-- renaming a category refreshes the search words of its products
create or replace function private.category_renamed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin update public.products set search_text = '' where category_id = new.id; return null; end $$;
create trigger categories_renamed after update of name on public.categories
  for each row when (old.name is distinct from new.name) execute function private.category_renamed();

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  -- a path in the 'media' bucket, or a path starting with / for a picture shipped with the site
  storage_path text not null,
  alt text not null default '',
  sort_order int not null default 0,
  is_primary boolean not null default false,
  -- transparent cut-outs are shown whole on a tinted tile instead of filling it
  is_cutout boolean not null default false,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, sort_order);
create unique index product_images_one_primary on public.product_images (product_id) where is_primary;

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  color_name text check (char_length(color_name) between 1 and 40),
  color_hex text check (color_hex ~ '^#[0-9a-fA-F]{6}$'),
  size text check (char_length(size) between 1 and 40),
  price_paisa bigint check (price_paisa > 0),
  stock int not null default 0 check (stock >= 0),
  sku text unique,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint variant_has_option check (color_name is not null or size is not null),
  constraint variant_unique_option unique nulls not distinct (product_id, color_name, size)
);
create index product_variants_product_idx on public.product_variants (product_id, sort_order);

create or replace function private.sync_product_stock() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_product uuid := coalesce(new.product_id, old.product_id);
begin
  if exists (select 1 from public.product_variants where product_id = v_product) then
    update public.products p
       set stock = (select coalesce(sum(v.stock), 0) from public.product_variants v
                     where v.product_id = v_product and v.is_active)
     where p.id = v_product;
  end if;
  return null;
end $$;
create trigger variants_sync_stock after insert or update or delete on public.product_variants
  for each row execute function private.sync_product_stock();

-- ---------------------------------------------------------------- selling
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text not null unique,
  email text,
  address text,
  city text,
  postal_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code = upper(code) and code ~ '^[A-Z0-9_-]{3,30}$'),
  kind text not null check (kind in ('percentage', 'fixed')),
  -- percentage: 1 to 100. fixed: paisa.
  value bigint not null check (value > 0),
  min_order_paisa bigint not null default 0 check (min_order_paisa >= 0),
  usage_limit int check (usage_limit > 0),
  used_count int not null default 0 check (used_count >= 0),
  expires_at timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint percentage_range check (kind <> 'percentage' or value <= 100)
);

create table public.payment_methods (
  id text primary key check (id ~ '^[a-z_]{2,30}$'),
  name text not null,
  description text not null default '',
  instructions text not null default '',
  account_title text not null default '',
  account_number text not null default '',
  -- manual methods need a payment proof that an administrator checks
  is_manual boolean not null default false,
  is_enabled boolean not null default false,
  sort_order int not null default 0,
  updated_at timestamptz not null default now(),
  constraint manual_needs_account check (not (is_manual and is_enabled) or account_number <> '')
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  -- secret that lets the customer open their own confirmation page
  access_token uuid not null unique default gen_random_uuid(),
  idempotency_key uuid not null unique,
  customer_id uuid references public.customers (id) on delete set null,
  customer_name text not null,
  phone text not null,
  email text not null,
  address text not null,
  city text not null,
  postal_code text,
  customer_notes text not null default '',
  subtotal_paisa bigint not null check (subtotal_paisa >= 0),
  discount_paisa bigint not null default 0 check (discount_paisa >= 0),
  shipping_paisa bigint not null default 0 check (shipping_paisa >= 0),
  total_paisa bigint not null,
  discount_code_id uuid references public.discount_codes (id) on delete set null,
  discount_code text,
  status text not null default 'pending' check (status in
    ('pending', 'confirmed', 'in_production', 'ready', 'shipped', 'delivered', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint total_adds_up check (total_paisa = subtotal_paisa - discount_paisa + shipping_paisa and total_paisa >= 0)
);
create index orders_created_idx on public.orders (created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_customer_idx on public.orders (customer_id);
create index orders_phone_idx on public.orders (phone, created_at desc);
create index orders_discount_idx on public.orders (discount_code_id);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  -- snapshots, so old orders never change when a product does
  product_name text not null,
  variant_label text,
  image_path text,
  customization text not null default '',
  unit_price_paisa bigint not null check (unit_price_paisa > 0),
  quantity int not null check (quantity > 0),
  line_total_paisa bigint generated always as (unit_price_paisa * quantity) stored
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders (id) on delete cascade,
  method_id text not null references public.payment_methods (id),
  amount_paisa bigint not null check (amount_paisa >= 0),
  status text not null default 'pending' check (status in
    ('pending', 'submitted', 'verified', 'rejected', 'refunded')),
  reference text,
  proof_path text,
  submitted_at timestamptz,
  verified_at timestamptz,
  verified_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_method_idx on public.payments (method_id);
create index payments_status_idx on public.payments (status);
create index payments_verified_by_idx on public.payments (verified_by);

create table public.order_status_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  kind text not null check (kind in ('order', 'payment')),
  from_status text,
  to_status text not null,
  changed_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_history_order_idx on public.order_status_history (order_id, created_at);
create index order_history_changed_by_idx on public.order_status_history (changed_by);

create table public.order_notes (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 2000),
  author_id uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_notes_order_idx on public.order_notes (order_id, created_at);
create index order_notes_author_idx on public.order_notes (author_id);

-- ---------------------------------------------------------------- content
create table public.store_settings (
  id boolean primary key default true check (id),
  brand_name text not null default 'Jenaya',
  logo_path text,
  contact_email text not null default '',
  whatsapp_number text not null default '',
  instagram_url text not null default '',
  currency_code text not null default 'PKR' check (currency_code ~ '^[A-Z]{3}$'),
  currency_symbol text not null default 'Rs' check (char_length(currency_symbol) between 1 and 5),
  shipping_paisa bigint not null default 0 check (shipping_paisa >= 0),
  free_shipping_threshold_paisa bigint check (free_shipping_threshold_paisa > 0),
  shipping_confirmed boolean not null default false,
  business_address text not null default '',
  order_policy text not null default '',
  low_stock_threshold int not null default 2 check (low_stock_threshold >= 0),
  updated_at timestamptz not null default now()
);

create table public.homepage_sections (
  key text primary key check (key in
    ('announcement', 'hero', 'categories', 'featured', 'story', 'instagram', 'newsletter')),
  heading text not null default '',
  body text not null default '',
  images text[] not null default '{}',
  primary_label text not null default '',
  primary_href text not null default '',
  secondary_label text not null default '',
  secondary_href text not null default '',
  is_visible boolean not null default true,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.instagram_posts (
  id uuid primary key default gen_random_uuid(),
  image_path text not null,
  caption text not null default '',
  link text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.content_pages (
  slug text primary key,
  title text not null,
  body text not null default '',
  -- false shows a "draft" notice on the public page until the owner approves the wording
  is_approved boolean not null default false,
  updated_at timestamptz not null default now()
);

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email)),
  created_at timestamptz not null default now()
);

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  phone text not null default '',
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
create index contact_messages_created_idx on public.contact_messages (created_at desc);

do $$
declare t text;
begin
  foreach t in array array['profiles','categories','products','product_variants','customers','discount_codes',
    'payment_methods','orders','payments','store_settings','homepage_sections','content_pages'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;
