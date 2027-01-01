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
    ('Akrilik Cahaya Pagi', 'seserahan', '/images/hero-sunlit-arch.jpg', 'Box seserahan akrilik bening dengan bunga lili putih di dekat jendela lengkung terang', 'Ivory · Putih · Sage', E'Bahan: Akrilik bening 3mm, alas kayu oak terang, bunga lili putih, pita satin ivory\nAlat: Box akrilik tutup penuh, penyangga lipatan kain, pin kain non-bekas, kartu label nama\nLainnya: Cocok untuk akad siang terang; tim datang merangkai langsung di lokasi.', 'Lihat Produk Box Akrilik', '/produk?kategori=seserahan&filter=akrilik', 1),
    ('Seri Kayu & Sage', 'seserahan', '/images/hero-seserahan.jpg', 'Rangkaian box seserahan kayu muda bernuansa ivory dan sage', 'Oak Muda · Ivory · Sage', E'Bahan: Nampan kayu oak finishing matte, kain linen ivory, pita satin sage, daun zaitun kering\nAlat: Set nampan kayu seragam, busa penahan botol parfum, penyangga mukena/kain, perekat aman\nLainnya: Nuansa hangat dan rapi untuk acara lamaran maupun akad keluarga.', 'Lihat Produk Nampan Kayu', '/produk?kategori=seserahan&filter=kayu', 2),
    ('Detail Pita Sage', 'seserahan', '/images/prod-seserahan-acrylic.jpg', 'Kotak seserahan akrilik dengan hiasan pita sage hijau lembut', 'Bening · Sage · Champagne', E'Bahan: Akrilik bening sudut tipis, pita satin sage, aksen daun kering & kertas cotton\nAlat: Penyangga lipatan mukena & sajadah, alas kain tipis, pengikat transparan, label pasangan\nLainnya: Fokus menonjolkan hantaran perlengkapan ibadah agar tetap tegak selama prosesi.', 'Lihat Produk Perlengkapan Ibadah', '/produk?kategori=seserahan&filter=ibadah', 3),
    ('Nampan Kayu Dusty Rose', 'seserahan', '/images/prod-seserahan-wood.jpg', 'Nampan kayu jati muda berhias pita dusty rose untuk hantaran', 'Kayu Hangat · Dusty Rose', E'Bahan: Kayu jati muda pelindung matte, pita dusty rose, rangkaian kering lunaria\nAlat: Nampan kayu tepi tinggi, kain alas pelapis ivory, penyangga kotak perhiasan, kartu pesan\nLainnya: Cocok untuk konsep rumah tangga hangat dengan palet warna tanah lembut.', 'Lihat Produk Nampan Kayu', '/produk?kategori=seserahan&filter=kayu', 4),
    ('Komposisi Set Hantaran', 'seserahan', '/images/cat-seserahan.jpg', 'Tiga kotak seserahan kaca dan kayu tertata rapi di atas kain linen', 'Linen · Kayu · Putih', E'Bahan: Wadah kaca berbingkai tipis, kain linen tebal ivory, nampan kayu natural\nAlat: Set box kaca bertingkat, bantalan penopang skincare & sepatu, pin penata kain, tag nama\nLainnya: Proporsi ketinggian bertingkat agar mudah difoto dan tertata saat serah terima.', 'Lihat Produk Kaca & Linen', '/produk?kategori=seserahan&filter=kaca-linen', 5),
    ('Undangan Lintas Perangkat', 'undangan_digital', '/images/cat-undangan.jpg', 'Tampilan tema undangan digital Serah.in di ponsel dan laptop di atas linen', 'Ivory · Charcoal · Sage', E'Bahan: Tipografi serif editorial, palet ivory & charcoal, ornamen daun zaitun SVG ringan\nAlat: Halaman responsif ponsel & desktop, peta Google Maps, RSVP online, buku ucapan, amplop digital\nLainnya: Masa aktif hosting maksimal 1 tahun dengan revisi sesuai paket yang dipilih.', 'Lihat Produk Editorial & Zaitun', '/produk?kategori=undangan-digital&filter=editorial', 6),
    ('Nuansa Kertas Cotton', 'undangan_digital', '/images/hero-detail.jpg', 'Detail kertas cotton ivory dengan segel wax dan ornamen daun kering', 'Krem Cotton · Olive', E'Bahan: Latar kertas cotton krem hangat, garis pembatas tipis, kontras teks mudah dibaca\nAlat: Jadwal akad & resepsi, tautan kalender, daftar nama tamu khusus, peta lokasi, galeri foto\nLainnya: Tampilan tenang tanpa animasi berlebihan, nyaman dibuka tamu lintas usia.', 'Lihat Produk Minimalis Cotton', '/produk?kategori=undangan-digital&filter=minimalis', 7),
    ('Palet Taman Botanical', 'undangan_digital', '/images/feature-bridal-meadow.jpg', 'Suasana taman bunga putih cerah sebagai inspirasi palet pernikahan natural', 'Putih · Hijau Daun · Krem', E'Bahan: Palet taman putih, hijau daun sage, sentuhan dusty rose & clay lembut\nAlat: Hitung mundur acara, kisah singkat pasangan, panduan dress code, RSVP, galeri prewedding\nLainnya: Ideal untuk resepsi taman atau acara sore yang serasi dengan warna pita seserahan.', 'Lihat Produk Dusty Rose & Taman', '/produk?kategori=undangan-digital&filter=botanical-rose', 8)
) as v(title, category, image_url, alt_text, palette, material_note, cta_label, cta_href, sort_order)
where not exists (select 1 from public.gallery_items limit 1);
