-- Revenue sharing configuration: operational cost percentages and partner/investor shares.
-- Formula (Option A): Gross Paid Revenue - Operational Cost (%) = Net Profit -> divided among active partners (max 100%).

create table if not exists public.revenue_cost_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount_type text not null default 'percent' check (amount_type in ('percent', 'fixed')),
  percent numeric(5,2) not null check (percent >= 0 and percent <= 95),
  fixed_amount numeric(14,0) not null default 0 check (fixed_amount >= 0),
  note text not null default '',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_revenue_cost_items_sort
  on public.revenue_cost_items (is_active, sort_order, created_at);

drop trigger if exists trg_revenue_cost_items_updated_at on public.revenue_cost_items;
create trigger trg_revenue_cost_items_updated_at
  before update on public.revenue_cost_items
  for each row execute function public.set_updated_at();

alter table public.revenue_cost_items enable row level security;

drop policy if exists "revenue_cost_items_admin_all" on public.revenue_cost_items;
create policy "revenue_cost_items_admin_all"
  on public.revenue_cost_items for all
  using (public.is_admin())
  with check (public.is_admin());

-- Seed 3 editable default operational cost buckets (total 20%) only if table is empty.
insert into public.revenue_cost_items (name, percent, note, sort_order, is_active)
select v.name, v.percent, v.note, v.sort_order, true
from (
  values
    ('Bahan & Dekorasi', 10.00::numeric(5,2), 'Pita, bunga, perawatan box & nampan', 1),
    ('Transport & Hias Lokasi', 5.00::numeric(5,2), 'BBM, akomodasi & perjalanan tim ke lokasi', 2),
    ('Hosting & Operasional Studio', 5.00::numeric(5,2), 'Server undangan digital, internet & operasional', 3)
) as v(name, percent, note, sort_order)
where not exists (select 1 from public.revenue_cost_items limit 1);

create table if not exists public.revenue_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  role text not null default 'partner' check (role in ('pengelola', 'investor', 'partner')),
  share_percent numeric(5,2) not null check (share_percent >= 0 and share_percent <= 100),
  performance_bonus numeric(14,0) not null default 0 check (performance_bonus >= 0),
  salary_bonus numeric(14,0) not null default 0 check (salary_bonus >= 0),
  initial_capital numeric(14,0) not null default 0 check (initial_capital >= 0),
  payout_method text not null default '',
  payout_account_number text not null default '',
  payout_account_name text not null default '',
  note text not null default '',
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_revenue_partners_sort
  on public.revenue_partners (is_active, sort_order, created_at);

drop trigger if exists trg_revenue_partners_updated_at on public.revenue_partners;
create trigger trg_revenue_partners_updated_at
  before update on public.revenue_partners
  for each row execute function public.set_updated_at();

alter table public.revenue_partners enable row level security;

drop policy if exists "revenue_partners_admin_all" on public.revenue_partners;
create policy "revenue_partners_admin_all"
  on public.revenue_partners for all
  using (public.is_admin())
  with check (public.is_admin());
