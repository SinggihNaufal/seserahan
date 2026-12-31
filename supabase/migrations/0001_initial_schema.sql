-- Serah.in initial schema (PRD.md section 6)
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  phone text not null default '',
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references public.categories(id) on delete restrict,
  name text not null,
  slug text not null unique,
  short_description text not null default '',
  description text not null default '',
  base_price numeric(12, 2) not null check (base_price >= 0),
  cover_image text not null default '',
  is_active boolean not null default true,
  is_featured boolean not null default false,
  product_type text not null check (product_type in ('seserahan', 'undangan_digital')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  image_url text not null,
  alt_text text not null default '',
  sort_order int not null default 0
);

create table if not exists public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  name text not null,
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  is_active boolean not null default true
);

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  user_id uuid not null references public.profiles(id) on delete restrict,
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  event_date date null,
  shipping_address text null,
  customer_note text null,
  subtotal numeric(12, 2) not null check (subtotal >= 0),
  total numeric(12, 2) not null check (total >= 0),
  order_status text not null default 'pending_payment' check (
    order_status in (
      'pending_payment',
      'payment_submitted',
      'confirmed',
      'in_progress',
      'ready',
      'completed',
      'cancelled'
    )
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  product_id uuid null references public.products(id) on delete set null,
  variant_id uuid null,
  product_name_snapshot text not null,
  variant_name_snapshot text not null default '',
  unit_price numeric(12, 2) not null check (unit_price >= 0),
  quantity int not null check (quantity > 0 and quantity <= 100),
  line_total numeric(12, 2) not null check (line_total >= 0),
  custom_details jsonb not null default '{}'::jsonb
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  method text not null default 'qris_demo',
  amount numeric(12, 2) not null check (amount >= 0),
  payment_status text not null default 'unpaid' check (
    payment_status in (
      'unpaid',
      'paid_demo',
      'submitted_for_review',
      'paid_manual',
      'failed',
      'expired',
      'refunded'
    )
  ),
  is_demo boolean not null default true,
  proof_url text null,
  paid_at timestamptz null,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.profiles(id) on delete restrict,
  action text not null,
  entity_type text not null,
  entity_id uuid null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_products_slug on public.products (slug);
create index if not exists idx_products_category_id on public.products (category_id);
create index if not exists idx_orders_user_id on public.orders (user_id);
create index if not exists idx_orders_order_status on public.orders (order_status);
create index if not exists idx_orders_created_at on public.orders (created_at desc);
create index if not exists idx_payments_order_id on public.payments (order_id);
create index if not exists idx_admin_logs_created_at on public.admin_logs (created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, phone, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    coalesce(new.raw_user_meta_data ->> 'phone', ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Block client-side role escalation; only service_role or SQL superuser may change role.
create or replace function public.prevent_profile_role_change()
returns trigger
language plpgsql
as $$
declare
  jwt_role text := coalesce(auth.role(), current_setting('request.jwt.claim.role', true), '');
begin
  if new.role is distinct from old.role then
    if current_user not in ('postgres', 'supabase_admin') and jwt_role <> 'service_role' then
      raise exception 'Perubahan role tidak diizinkan dari client';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_profile_role_change on public.profiles;
create trigger trg_prevent_profile_role_change
  before update on public.profiles
  for each row execute function public.prevent_profile_role_change();

-- Atomic checkout RPC: prices and product availability are always re-read from DB.
create or replace function public.create_order_atomic(
  p_product_id uuid,
  p_variant_id uuid default null,
  p_quantity int default 1,
  p_customer_name text default '',
  p_customer_phone text default '',
  p_event_date date default null,
  p_shipping_address text default null,
  p_customer_note text default null,
  p_custom_details jsonb default '{}'::jsonb
)
returns table (order_id uuid, order_number text, total numeric(12, 2))
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_product public.products%rowtype;
  v_variant public.product_variants%rowtype;
  v_unit_price numeric(12, 2);
  v_variant_name text := '';
  v_qty int;
  v_total numeric(12, 2);
  v_order_number text;
  v_order_id uuid;
begin
  if v_user_id is null then
    raise exception 'Autentikasi diperlukan untuk membuat pesanan';
  end if;

  select email into v_email from auth.users where id = v_user_id;
  if v_email is null then
    raise exception 'Akun pengguna tidak ditemukan';
  end if;

  select * into v_product
  from public.products
  where id = p_product_id and is_active = true
  for share;

  if not found then
    raise exception 'Produk tidak tersedia atau sudah dinonaktifkan';
  end if;

  v_qty := case
    when v_product.product_type = 'undangan_digital' then 1
    else p_quantity
  end;

  if v_qty < 1 or v_qty > 50 then
    raise exception 'Jumlah pesanan harus antara 1 sampai 50';
  end if;

  if p_variant_id is not null then
    select * into v_variant
    from public.product_variants
    where id = p_variant_id
      and product_id = v_product.id
      and is_active = true
    for share;

    if not found then
      raise exception 'Paket atau varian produk tidak tersedia';
    end if;

    v_unit_price := v_variant.price;
    v_variant_name := v_variant.name;
  else
    v_unit_price := v_product.base_price;
    v_variant_name := 'Paket Standar';
  end if;

  v_total := v_unit_price * v_qty;
  v_order_number := 'WA-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.orders (
    order_number,
    user_id,
    customer_name,
    customer_email,
    customer_phone,
    event_date,
    shipping_address,
    customer_note,
    subtotal,
    total,
    order_status
  )
  values (
    v_order_number,
    v_user_id,
    trim(p_customer_name),
    v_email,
    trim(p_customer_phone),
    p_event_date,
    nullif(trim(coalesce(p_shipping_address, '')), ''),
    nullif(trim(coalesce(p_customer_note, '')), ''),
    v_total,
    v_total,
    'pending_payment'
  )
  returning id into v_order_id;

  insert into public.order_items (
    order_id,
    product_id,
    variant_id,
    product_name_snapshot,
    variant_name_snapshot,
    unit_price,
    quantity,
    line_total,
    custom_details
  )
  values (
    v_order_id,
    v_product.id,
    case when p_variant_id is not null then v_variant.id else null end,
    v_product.name,
    v_variant_name,
    v_unit_price,
    v_qty,
    v_total,
    coalesce(p_custom_details, '{}'::jsonb)
  );

  insert into public.payments (
    order_id,
    method,
    amount,
    payment_status,
    is_demo
  )
  values (
    v_order_id,
    'qris_demo',
    v_total,
    'unpaid',
    true
  );

  return query select v_order_id, v_order_number, v_total;
end;
$$;

revoke all on function public.create_order_atomic(uuid, uuid, int, text, text, date, text, text, jsonb) from public;
grant execute on function public.create_order_atomic(uuid, uuid, int, text, text, date, text, text, jsonb) to authenticated;
