-- Payroll upgrade: optional salary_bonus per partner plus immutable payout batch history.
-- Formula:
--   Omzet Lunas - Biaya Operasional = Laba Bersih
--   Laba Bersih - (Total Gaji/Honor Pokok + Total Bonus Gaji) = Sisa Laba Bagi Hasil (dibagi sesuai Porsi %)
--   Total Diterima = Gaji/Honor Pokok + Bonus Gaji + Bagi Hasil (%)

alter table public.revenue_partners
  add column if not exists salary_bonus numeric(14,0) not null default 0
    check (salary_bonus >= 0);

create table if not exists public.revenue_payout_batches (
  id uuid primary key default gen_random_uuid(),
  period_key text not null,
  period_label text not null,
  start_date text not null default '',
  end_date text not null default '',
  gross_revenue numeric(14,0) not null default 0,
  operational_amount numeric(14,0) not null default 0,
  net_profit numeric(14,0) not null default 0,
  total_base_honor numeric(14,0) not null default 0,
  total_salary_bonus numeric(14,0) not null default 0,
  distributable_profit numeric(14,0) not null default 0,
  total_distributed numeric(14,0) not null default 0,
  unallocated_amount numeric(14,0) not null default 0,
  note text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_revenue_payout_batches_created_at
  on public.revenue_payout_batches (created_at desc);

alter table public.revenue_payout_batches enable row level security;

drop policy if exists "revenue_payout_batches_admin_all" on public.revenue_payout_batches;
create policy "revenue_payout_batches_admin_all"
  on public.revenue_payout_batches for all
  using (public.is_admin())
  with check (public.is_admin());

create table if not exists public.revenue_payout_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.revenue_payout_batches(id) on delete cascade,
  partner_id uuid references public.revenue_partners(id) on delete set null,
  partner_name text not null,
  partner_role text not null,
  initial_capital numeric(14,0) not null default 0,
  capital_ratio_percent numeric(5,2) not null default 0,
  base_honor numeric(14,0) not null default 0,
  salary_bonus numeric(14,0) not null default 0,
  share_percent numeric(5,2) not null default 0,
  share_amount numeric(14,0) not null default 0,
  total_amount numeric(14,0) not null default 0,
  payout_destination text not null default '',
  transfer_status text not null default 'pending' check (transfer_status in ('pending', 'paid')),
  paid_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_revenue_payout_items_batch
  on public.revenue_payout_items (batch_id, created_at asc);

create index if not exists idx_revenue_payout_items_partner_status
  on public.revenue_payout_items (partner_id, transfer_status);

alter table public.revenue_payout_items enable row level security;

drop policy if exists "revenue_payout_items_admin_all" on public.revenue_payout_items;
create policy "revenue_payout_items_admin_all"
  on public.revenue_payout_items for all
  using (public.is_admin())
  with check (public.is_admin());
