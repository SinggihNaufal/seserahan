-- Add optional performance bonus (Honor / Bonus Kinerja) in whole Rupiah per partner/manager.
-- Formula (Skema A):
--   Omzet Lunas - Biaya Operasional = Laba Bersih
--   Laba Bersih - Total Honor Kinerja = Sisa Laba Bagi Hasil (dibagi sesuai Porsi %)
--   Total Diterima = Honor Kinerja (Rp) + Bagi Hasil (%)
alter table public.revenue_partners
  add column if not exists performance_bonus numeric(14,0) not null default 0
    check (performance_bonus >= 0);
