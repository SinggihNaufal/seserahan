-- Dedicated table for digital invitation revisions (3 free revisions per order, Rp25.000 extra via QRIS invoice).

create table if not exists public.invitation_revisions (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  revision_number int not null check (revision_number >= 1),
  is_paid_extra boolean not null default false,
  fee_amount numeric(12, 2) not null default 0 check (fee_amount >= 0),
  invoice_number text null unique,
  request_note text not null,
  admin_note text null,
  status text not null default 'requested' check (
    status in ('requested', 'invoice_sent', 'paid', 'completed', 'cancelled')
  ),
  invoice_sent_at timestamptz null,
  paid_at timestamptz null,
  completed_at timestamptz null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_invitation_revisions_order_id
  on public.invitation_revisions (order_id);
create index if not exists idx_invitation_revisions_user_id
  on public.invitation_revisions (user_id);
create index if not exists idx_invitation_revisions_status
  on public.invitation_revisions (status);
create index if not exists idx_invitation_revisions_created_at
  on public.invitation_revisions (created_at desc);
create unique index if not exists idx_invitation_revisions_one_open_per_order
  on public.invitation_revisions (order_id)
  where status in ('requested', 'invoice_sent', 'paid');

drop trigger if exists trg_invitation_revisions_updated_at on public.invitation_revisions;
create trigger trg_invitation_revisions_updated_at
  before update on public.invitation_revisions
  for each row execute function public.set_updated_at();

alter table public.invitation_revisions enable row level security;

drop policy if exists "invitation_revisions_select_own_or_admin" on public.invitation_revisions;
create policy "invitation_revisions_select_own_or_admin"
  on public.invitation_revisions for select
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "invitation_revisions_admin_insert" on public.invitation_revisions;
create policy "invitation_revisions_admin_insert"
  on public.invitation_revisions for insert
  with check (public.is_admin());

drop policy if exists "invitation_revisions_admin_update" on public.invitation_revisions;
create policy "invitation_revisions_admin_update"
  on public.invitation_revisions for update
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "invitation_revisions_admin_delete" on public.invitation_revisions;
create policy "invitation_revisions_admin_delete"
  on public.invitation_revisions for delete
  using (public.is_admin());
