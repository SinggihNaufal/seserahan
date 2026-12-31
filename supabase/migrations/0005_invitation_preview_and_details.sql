-- Serah.in v3: tautan pratinjau undangan digital.
-- Aman dijalankan ulang (idempotent) di SQL Editor Supabase.

alter table public.products
  add column if not exists preview_url text not null default '';

update public.products
set preview_url = '/undangan/' || slug
where product_type = 'undangan_digital'
  and coalesce(trim(preview_url), '') = '';
