-- Track initial capital / investment amount (Modal Awal in whole Rupiah) per investor, manager, or partner.
alter table public.revenue_partners
  add column if not exists initial_capital numeric(14,0) not null default 0
    check (initial_capital >= 0);
