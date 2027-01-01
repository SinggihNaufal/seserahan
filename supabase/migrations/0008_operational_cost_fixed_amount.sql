-- Allow operational cost items to be stored as either a percentage of gross paid revenue or a fixed Rupiah amount.
alter table public.revenue_cost_items
  add column if not exists amount_type text not null default 'percent'
    check (amount_type in ('percent', 'fixed'));

alter table public.revenue_cost_items
  add column if not exists fixed_amount numeric(14,0) not null default 0
    check (fixed_amount >= 0);
