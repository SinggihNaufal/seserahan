-- Managed Lookbook / Detail Material & Suasana items for /galeri and homepage #galeri-preview.
create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null check (category in ('seserahan', 'undangan_digital')),
  image_url text not null,
  alt_text text not null default '',
  palette text not null default '',
  material_note text not null default '',
  cta_label text not null default 'Lihat Produk',
  cta_href text not null default '/produk',
  sort_order int not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_gallery_items_sort
  on public.gallery_items (is_active, sort_order, created_at);

drop trigger if exists trg_gallery_items_updated_at on public.gallery_items;
create trigger trg_gallery_items_updated_at
  before update on public.gallery_items
  for each row execute function public.set_updated_at();

alter table public.gallery_items enable row level security;

drop policy if exists "gallery_items_select_public" on public.gallery_items;
create policy "gallery_items_select_public"
  on public.gallery_items for select
  using (is_active = true or public.is_admin());

drop policy if exists "gallery_items_admin_all" on public.gallery_items;
create policy "gallery_items_admin_all"
  on public.gallery_items for all
  using (public.is_admin())
  with check (public.is_admin());

-- Seed initial studio items if table is empty.
insert into public.gallery_items (title, category, image_url, alt_text, palette, material_note, cta_label, cta_href, sort_order, is_active)
select v.title, v.category, v.image_url, v.alt_text, v.palette, v.material_note, v.cta_label, v.cta_href, v.sort_order, true
from (
  values
    ('Akrilik Cahaya Pagi', 'seserahan', '/images/hero-sunlit-arch.jpg', 'Box seserahan akrilik bening dengan bunga lili putih di dekat jendela lengkung terang', 'Ivory · Putih · Sage', 'Tutup akrilik bening tebal dengan tata bunga putih bersih untuk akad siang.', 'Lihat Hias dan Sewa Seserahan', '/produk?kategori=seserahan', 1),
    ('Seri Kayu & Sage', 'seserahan', '/images/hero-seserahan.jpg', 'Rangkaian box seserahan kayu muda bernuansa ivory dan sage', 'Oak Muda · Ivory · Sage', 'Nampan kayu seragam dengan pita kain natural untuk lamaran dan akad.', 'Lihat Hias dan Sewa Seserahan', '/produk?kategori=seserahan', 2),
    ('Detail Pita Sage', 'seserahan', '/images/prod-seserahan-acrylic.jpg', 'Kotak seserahan akrilik dengan hiasan pita sage hijau lembut', 'Bening · Sage · Champagne', 'Aksen pita satin tipis agar isi hantaran tetap menjadi pusat perhatian.', 'Lihat Hias dan Sewa Seserahan', '/produk?kategori=seserahan', 3),
    ('Nampan Kayu Dusty Rose', 'seserahan', '/images/prod-seserahan-wood.jpg', 'Nampan kayu jati muda berhias pita dusty rose untuk hantaran', 'Kayu Hangat · Dusty Rose', 'Cocok untuk konsep rumah tangga hangat dengan sentuhan warna tanah lembut.', 'Lihat Hias dan Sewa Seserahan', '/produk?kategori=seserahan', 4),
    ('Komposisi Set Hantaran', 'seserahan', '/images/cat-seserahan.jpg', 'Tiga kotak seserahan kaca dan kayu tertata rapi di atas kain linen', 'Linen · Kayu · Putih', 'Proporsi ketinggian bertingkat agar mudah difoto dan tertata saat serah terima.', 'Lihat Hias dan Sewa Seserahan', '/produk?kategori=seserahan', 5),
    ('Undangan Lintas Perangkat', 'undangan_digital', '/images/cat-undangan.jpg', 'Tampilan tema undangan digital Serah.in di ponsel dan laptop di atas linen', 'Ivory · Charcoal · Sage', 'Tata letak web ringan untuk layar ponsel tamu maupun desktop keluarga.', 'Buka Pratinjau Undangan', '/undangan/tema-daun-zaitun-editorial', 6),
    ('Nuansa Kertas Cotton', 'undangan_digital', '/images/hero-detail.jpg', 'Detail kertas cotton ivory dengan segel wax dan ornamen daun kering', 'Krem Cotton · Olive', 'Inspirasi tipografi serif editorial dan aksen botani halus pada tema digital.', 'Lihat Undangan Digital', '/produk?kategori=undangan-digital', 7),
    ('Palet Taman Botanical', 'undangan_digital', '/images/feature-bridal-meadow.jpg', 'Suasana taman bunga putih cerah sebagai inspirasi palet pernikahan natural', 'Putih · Hijau Daun · Krem', 'Referensi warna terang dan tenang untuk perpaduan seserahan dan undangan.', 'Lihat Undangan Digital', '/produk?kategori=undangan-digital', 8)
) as v(title, category, image_url, alt_text, palette, material_note, cta_label, cta_href, sort_order)
where not exists (select 1 from public.gallery_items limit 1);
