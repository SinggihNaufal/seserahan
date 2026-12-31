-- Serah.in v2 upgrade: rental-only seserahan, product terms, cart, return tracking.
-- Aman dijalankan ulang (idempotent) di SQL Editor Supabase.

alter table public.products
  add column if not exists terms_conditions text not null default '';

alter table public.orders
  add column if not exists rental_start_date date null,
  add column if not exists return_date date null,
  add column if not exists return_status text not null default 'not_applicable',
  add column if not exists damage_fee numeric(12, 2) not null default 0,
  add column if not exists return_notes text null;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'orders_return_status_check'
  ) then
    alter table public.orders
      add constraint orders_return_status_check check (
        return_status in ('not_applicable', 'scheduled', 'rented', 'returned', 'late', 'damaged')
      );
  end if;
  if not exists (
    select 1 from pg_constraint where conname = 'orders_damage_fee_check'
  ) then
    alter table public.orders
      add constraint orders_damage_fee_check check (damage_fee >= 0);
  end if;
end $$;

alter table public.order_items
  add column if not exists product_type_snapshot text not null default 'seserahan',
  add column if not exists terms_snapshot text not null default '';

-- Convert any previous ownership variant to rental-only.
update public.product_variants
set
  name = 'Sewa Box Akrilik Premium + Hias',
  description = 'Sewa box akrilik premium lengkap penataan perlengkapan ibadah dari customer.'
where name = 'Box Hak Milik + Hias';

-- Populate default terms for existing products that do not yet have custom clauses.
update public.products
set terms_conditions = E'Khusus sewa (bukan beli putus).\nMasa sewa standar 3 hari (pengambilan H-1, pengembalian sesuai tanggal yang disepakati).\nDenda kerusakan ringan/sedang box atau properti Rp50.000 per unit.\nBiaya keterlambatan pengembalian Rp25.000 per hari per set.\nBarang hilang atau pecah total dikenakan penggantian sesuai harga unit.'
where product_type = 'seserahan' and coalesce(trim(terms_conditions), '') = '';

update public.products
set terms_conditions = E'Masa aktif hosting website undangan digital maksimal 1 tahun sejak tanggal publikasi atau acara.\nRevisi data teks mengikuti kuota paket yang dipilih.\nMateri foto, jadwal, dan data acara disediakan oleh pemesan.\nPesanan dicatat sebagai layanan pembuatan undangan (tidak otomatis mempublikasikan subdomain).'
where product_type = 'undangan_digital' and coalesce(trim(terms_conditions), '') = '';

-- Persistent per-user shopping cart.
create table if not exists public.cart_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  variant_id uuid null references public.product_variants(id) on delete set null,
  quantity int not null default 1 check (quantity > 0 and quantity <= 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_cart_items_unique
  on public.cart_items (user_id, product_id, coalesce(variant_id, '00000000-0000-0000-0000-000000000000'::uuid));

create index if not exists idx_cart_items_user_id on public.cart_items (user_id);
create index if not exists idx_orders_return_date on public.orders (return_date) where return_date is not null;

drop trigger if exists trg_cart_items_updated_at on public.cart_items;
create trigger trg_cart_items_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

alter table public.cart_items enable row level security;

drop policy if exists "cart_items_select_own" on public.cart_items;
create policy "cart_items_select_own"
  on public.cart_items for select
  using (user_id = auth.uid());

drop policy if exists "cart_items_insert_own" on public.cart_items;
create policy "cart_items_insert_own"
  on public.cart_items for insert
  with check (user_id = auth.uid());

drop policy if exists "cart_items_update_own" on public.cart_items;
create policy "cart_items_update_own"
  on public.cart_items for update
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "cart_items_delete_own" on public.cart_items;
create policy "cart_items_delete_own"
  on public.cart_items for delete
  using (user_id = auth.uid());

-- Atomic multi-item cart checkout RPC: re-reads all active prices from DB.
create or replace function public.create_cart_order_atomic(
  p_customer_name text default '',
  p_customer_phone text default '',
  p_event_date date default null,
  p_rental_start_date date default null,
  p_return_date date default null,
  p_shipping_address text default null,
  p_customer_note text default null,
  p_custom_details jsonb default '{}'::jsonb
)
returns table (order_id uuid, order_number text, total numeric(12, 2), item_count int)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_cart_count int := 0;
  v_has_rental boolean := false;
  v_subtotal numeric(12, 2) := 0;
  v_total_units int := 0;
  v_order_number text;
  v_order_id uuid;
  v_rec record;
  v_unit_price numeric(12, 2);
  v_variant_name text;
  v_line_total numeric(12, 2);
begin
  if v_user_id is null then
    raise exception 'Autentikasi diperlukan untuk checkout';
  end if;

  select email into v_email from auth.users where id = v_user_id;
  if v_email is null then
    raise exception 'Akun pengguna tidak ditemukan';
  end if;

  for v_rec in
    select
      c.id as cart_id,
      c.product_id,
      c.variant_id,
      c.quantity,
      p.name as product_name,
      p.product_type,
      p.base_price,
      p.is_active as product_active,
      p.terms_conditions,
      v.name as variant_name,
      v.price as variant_price,
      v.is_active as variant_active
    from public.cart_items c
    join public.products p on p.id = c.product_id
    left join public.product_variants v on v.id = c.variant_id and v.product_id = p.id
    where c.user_id = v_user_id
    for share of p
  loop
    v_cart_count := v_cart_count + 1;
    if not v_rec.product_active then
      raise exception 'Produk % sudah tidak tersedia', v_rec.product_name;
    end if;
    if v_rec.variant_id is not null and (v_rec.variant_name is null or not v_rec.variant_active) then
      raise exception 'Varian produk % sudah tidak tersedia', v_rec.product_name;
    end if;
    if v_rec.quantity < 1 or v_rec.quantity > 50 then
      raise exception 'Jumlah produk % harus antara 1 sampai 50', v_rec.product_name;
    end if;

    v_unit_price := coalesce(v_rec.variant_price, v_rec.base_price);
    v_subtotal := v_subtotal + (v_unit_price * v_rec.quantity);
    v_total_units := v_total_units + v_rec.quantity;

    if v_rec.product_type = 'seserahan' then
      v_has_rental := true;
    end if;
  end loop;

  if v_cart_count = 0 then
    raise exception 'Keranjang masih kosong';
  end if;

  if v_has_rental and p_return_date is null then
    raise exception 'Tanggal pengembalian wajib diisi untuk pesanan hias dan sewa seserahan';
  end if;

  if p_rental_start_date is not null and p_return_date is not null and p_return_date < p_rental_start_date then
    raise exception 'Tanggal pengembalian tidak boleh sebelum tanggal mulai sewa';
  end if;

  v_order_number := 'WA-' || to_char(now() at time zone 'Asia/Jakarta', 'YYYYMMDD') || '-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));

  insert into public.orders (
    order_number,
    user_id,
    customer_name,
    customer_email,
    customer_phone,
    event_date,
    rental_start_date,
    return_date,
    return_status,
    damage_fee,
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
    case when v_has_rental then p_rental_start_date else null end,
    case when v_has_rental then p_return_date else null end,
    case when v_has_rental then 'scheduled' else 'not_applicable' end,
    0,
    nullif(trim(coalesce(p_shipping_address, '')), ''),
    nullif(trim(coalesce(p_customer_note, '')), ''),
    v_subtotal,
    v_subtotal,
    'pending_payment'
  )
  returning id into v_order_id;

  for v_rec in
    select
      c.product_id,
      c.variant_id,
      c.quantity,
      p.name as product_name,
      p.product_type,
      p.base_price,
      p.terms_conditions,
      v.name as variant_name,
      v.price as variant_price
    from public.cart_items c
    join public.products p on p.id = c.product_id
    left join public.product_variants v on v.id = c.variant_id and v.product_id = p.id
    where c.user_id = v_user_id
  loop
    v_unit_price := coalesce(v_rec.variant_price, v_rec.base_price);
    v_variant_name := coalesce(v_rec.variant_name, 'Paket Standar');
    v_line_total := v_unit_price * v_rec.quantity;

    insert into public.order_items (
      order_id,
      product_id,
      variant_id,
      product_name_snapshot,
      variant_name_snapshot,
      product_type_snapshot,
      terms_snapshot,
      unit_price,
      quantity,
      line_total,
      custom_details
    )
    values (
      v_order_id,
      v_rec.product_id,
      v_rec.variant_id,
      v_rec.product_name,
      v_variant_name,
      v_rec.product_type,
      coalesce(v_rec.terms_conditions, ''),
      v_unit_price,
      v_rec.quantity,
      v_line_total,
      coalesce(p_custom_details, '{}'::jsonb)
    );
  end loop;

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
    v_subtotal,
    'unpaid',
    true
  );

  delete from public.cart_items where user_id = v_user_id;

  return query select v_order_id, v_order_number, v_subtotal, v_total_units;
end;
$$;

revoke all on function public.create_cart_order_atomic(text, text, date, date, date, text, text, jsonb) from public;
grant execute on function public.create_cart_order_atomic(text, text, date, date, date, text, text, jsonb) to authenticated;
