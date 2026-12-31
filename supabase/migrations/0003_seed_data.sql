-- Serah.in curated seed data
-- Jalankan setelah 0001_initial_schema.sql dan 0002_rls_policies.sql.

insert into public.categories (name, slug, description, sort_order, is_active)
values
  (
    'Seserahan',
    'seserahan',
    'Paket hantaran, box akrilik, nampan kayu natural, dan penataan custom untuk lamaran maupun akad.',
    1,
    true
  ),
  (
    'Undangan Digital',
    'undangan-digital',
    'Paket layanan undangan berbasis website dengan pilihan tema botanical editorial yang tertata rapi.',
    2,
    true
  )
on conflict (slug) do nothing;

do $$
declare
  v_cat_seserahan uuid;
  v_cat_undangan uuid;
  v_pid uuid;
begin
  select id into v_cat_seserahan from public.categories where slug = 'seserahan';
  select id into v_cat_undangan from public.categories where slug = 'undangan-digital';

  -- Seserahan 1
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_seserahan,
    'Paket Seserahan Ivory Akrilik',
    'paket-seserahan-ivory-akrilik',
    'Box akrilik bening beralas kayu oak terang dengan pita satin sage dan bunga kering pilihan.',
    'Dirancang untuk pasangan yang menyukai tampilan bersih dan terukur. Setiap box menggunakan akrilik ketebalan 3mm dengan bingkai sudut tipis, alas kayu finishing natural, serta penataan kain dan botol parfum agar tetap rapi selama perjalanan acara.',
    1850000,
    '/images/prod-seserahan-acrylic.jpg',
    true,
    true,
    'seserahan'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/prod-seserahan-acrylic.jpg', 'Box seserahan akrilik bening dengan pita sage dan perlengkapan ivory', 1),
      (v_pid, '/images/hero-seserahan.jpg', 'Detail penataan box seserahan akrilik di atas kain linen hangat', 2);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Set 5 Box (Penataan Saja)', 'Sewa 5 box akrilik, penataan barang dari customer, pita sage dan aksen daun kering.', 1850000, true),
      (v_pid, 'Set 7 Box (Penataan Lengkap)', 'Sewa 7 box akrilik, dekorasi bunga kering tambahan, kartu label nama pasangan.', 2450000, true),
      (v_pid, 'Set 9 Box (Full Custom)', 'Sewa 9 box akrilik, konsultasi palet warna custom, dan pengantaran area kota.', 3150000, true);
  end if;

  -- Seserahan 2
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_seserahan,
    'Nampan Kayu Jati Dusty Rose',
    'nampan-kayu-jati-dusty-rose',
    'Nampan kayu jati muda berpadu pita dusty rose dan rangkaian kering lunaria.',
    'Pilihan hangat untuk acara lamaran keluarga maupun akad sederhana. Permukaan kayu dilapisi pelindung matte sehingga serat naturalnya tetap terasa tanpa kilap berlebih.',
    1650000,
    '/images/prod-seserahan-wood.jpg',
    true,
    true,
    'seserahan'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/prod-seserahan-wood.jpg', 'Nampan kayu jati muda dengan pita dusty rose dan kotak keramik', 1),
      (v_pid, '/images/cat-seserahan.jpg', 'Susunan tiga box seserahan kayu dan kaca di atas meja linen', 2);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Set 5 Nampan Kayu', 'Sewa 5 nampan jati muda, kain pelapis ivory, dan pita dusty rose.', 1650000, true),
      (v_pid, 'Set 7 Nampan Kayu', 'Sewa 7 nampan jati muda lengkap dengan aksen bunga kering dan label.', 2200000, true);
  end if;

  -- Seserahan 3
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_seserahan,
    'Set Hantaran Linen & Kaca',
    'set-hantaran-linen-dan-kaca',
    'Kombinasi wadah kaca berbingkai tipis dan alas linen tebal warna ivory.',
    'Cocok untuk perlengkapan ibadah, skincare, atau aksesori pernikahan. Komposisi diatur dengan ruang napas yang lega agar tiap benda terlihat jelas saat difoto maupun diserahkan.',
    2100000,
    '/images/cat-seserahan.jpg',
    true,
    true,
    'seserahan'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/cat-seserahan.jpg', 'Tiga kotak hantaran kaca dan kayu di atas meja berlapis linen', 1),
      (v_pid, '/images/prod-seserahan-acrylic.jpg', 'Close-up box bening berisi perlengkapan ibadah bernuansa krem', 2);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Set 5 Box Kaca', '5 wadah kaca beralas linen dan penataan dasar.', 2100000, true),
      (v_pid, 'Set 7 Box Kaca', '7 wadah kaca dengan komposisi warna pita pilihan.', 2750000, true);
  end if;

  -- Seserahan 4
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_seserahan,
    'Box Perlengkapan Ibadah Sage',
    'box-perlengkapan-ibadah-sage',
    'Penataan khusus mukena, sajadah, dan Al-Quran dengan pita sage serta ranting zaitun.',
    'Satu box fokus untuk perlengkapan ibadah yang sering menjadi hantaran utama. Termasuk penyangga lipatan kain agar mukena dan sajadah tetap tegak selama prosesi.',
    450000,
    '/images/hero-seserahan.jpg',
    true,
    false,
    'seserahan'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/hero-seserahan.jpg', 'Box seserahan tunggal berhias pita sage dan daun zaitun', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Jasa Hias + Sewa Box', 'Menggunakan perlengkapan dari customer (khusus sewa box).', 450000, true),
      (v_pid, 'Sewa Box Akrilik Premium + Hias', 'Sewa box akrilik premium lengkap penataan perlengkapan ibadah dari customer.', 790000, true);
  end if;

  -- Seserahan 5
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_seserahan,
    'Hantaran Lamaran Intimate 3 Box',
    'hantaran-lamaran-intimate-3-box',
    'Paket ringkas tiga box seragam untuk acara pertunangan skala keluarga kecil.',
    'Alternatif praktis untuk lamaran rumah. Terdiri dari tiga kotak ukuran proporsional dengan sentuhan kertas cotton dan segel wax warna tanah.',
    1150000,
    '/images/hero-detail.jpg',
    true,
    false,
    'seserahan'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/hero-detail.jpg', 'Detail kertas cotton dan segel wax bernuansa sage dan clay', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Set 3 Box Nampan Kayu', 'Penataan 3 nampan kayu natural dan pita linen.', 1150000, true),
      (v_pid, 'Set 3 Box Akrilik', 'Penataan 3 box akrilik bening dan bunga kering.', 1350000, true);
  end if;

  -- Seserahan 6
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_seserahan,
    'Custom Kurasi Isi Seserahan',
    'custom-kurasi-isi-seserahan',
    'Layanan pembelian isi dan penataan seserahan menyesuaikan daftar kebutuhan pasangan.',
    'Tim membantu mencari barang berdasarkan daftar prioritas serta anggaran Anda, lalu menatanya ke dalam box senada lengkap dengan kartu pesan sederhana.',
    3500000,
    '/images/prod-seserahan-wood.jpg',
    true,
    false,
    'seserahan'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/prod-seserahan-wood.jpg', 'Contoh penataan custom isi seserahan pada nampan kayu jati', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Kurasi Standar (5 Box)', 'Anggaran belanja isi dan sewa box untuk 5 hantaran.', 3500000, true),
      (v_pid, 'Kurasi Lengkap (7 Box)', 'Anggaran belanja isi dan sewa box untuk 7 hantaran.', 4900000, true);
  end if;

  -- Undangan Digital 1
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_undangan,
    'Tema Daun Zaitun Editorial',
    'tema-daun-zaitun-editorial',
    'Tata letak bersih berlatar ivory dengan tipografi serif modern dan aksen daun sage.',
    'Layanan pembuatan undangan digital satu halaman responsif untuk ponsel dan desktop. Mencakup informasi akad, resepsi, peta lokasi, form RSVP, dan buku ucapan tamu.',
    299000,
    '/images/cat-undangan.jpg',
    true,
    true,
    'undangan_digital'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/cat-undangan.jpg', 'Pratinjau undangan digital tema daun zaitun pada ponsel dan laptop', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Paket Esensial', 'Halaman utama, jadwal acara, peta Google Maps, dan 1 kali revisi data.', 299000, true),
      (v_pid, 'Paket Lengkap', 'Tambahan RSVP, galeri 12 foto, amplop digital, dan nama tamu khusus.', 499000, true),
      (v_pid, 'Paket Prioritas', 'Semua fitur lengkap dengan pengerjaan 2 hari kerja dan 3 kali revisi.', 699000, true);
  end if;

  -- Undangan Digital 2
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_undangan,
    'Tema Kertas Cotton Minimal',
    'tema-kertas-cotton-minimal',
    'Nuansa putih kertas hangat dengan garis tipis dan fokus pada keterbacaan jadwal acara.',
    'Cocok bagi pasangan yang menginginkan undangan digital tenang tanpa banyak elemen bergerak. Teks, tanggal, dan tautan lokasi disusun agar mudah dibuka keluarga lintas usia.',
    275000,
    '/images/hero-detail.jpg',
    true,
    true,
    'undangan_digital'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/hero-detail.jpg', 'Inspirasi tekstur kertas cotton untuk tema undangan digital minimal', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Paket Esensial', 'Desain tipografi bersih, detail lokasi, dan tautan kalender.', 275000, true),
      (v_pid, 'Paket Lengkap', 'Dilengkapi RSVP, galeri foto, dan custom daftar nama tamu.', 450000, true);
  end if;

  -- Undangan Digital 3
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_undangan,
    'Tema Senja Dusty Rose',
    'tema-senja-dusty-rose',
    'Sentuhan dusty rose lembut dan clay di atas ivory untuk resepsi sore atau taman.',
    'Paket undangan digital bernuansa hangat untuk acara sore dan malam. Memuat fitur hitung mundur, cerita singkat pasangan, daftar dress code, serta konfirmasi kehadiran.',
    325000,
    '/images/cat-undangan.jpg',
    true,
    true,
    'undangan_digital'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/cat-undangan.jpg', 'Mockup perangkat undangan digital tema senja dusty rose', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Paket Esensial', 'Informasi acara lengkap, peta lokasi, dan hitung mundur.', 325000, true),
      (v_pid, 'Paket Lengkap', 'Termasuk cerita pasangan, dress code, galeri, dan RSVP tamu.', 525000, true);
  end if;

  -- Undangan Digital 4
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_undangan,
    'Tema Arsip Monokrom Hangat',
    'tema-arsip-monokrom-hangat',
    'Perpaduan charcoal dan ivory dengan komposisi foto editorial dua kolom.',
    'Dirancang untuk menonjolkan foto prewedding tanpa gangguan warna berlebih. Tetap ringan dibuka pada jaringan ponsel dan nyaman dibaca di layar kecil.',
    349000,
    '/images/cat-undangan.jpg',
    true,
    false,
    'undangan_digital'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/cat-undangan.jpg', 'Tampilan editorial undangan digital monokrom hangat', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Paket Standar', 'Layout foto editorial, jadwal acara, dan buku tamu.', 349000, true),
      (v_pid, 'Paket Extended', 'Tambahan sub-acara terpisah untuk akad dan resepsi beda hari.', 549000, true);
  end if;

  -- Undangan Digital 5
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_undangan,
    'Tema Lamaran Intimate Linen',
    'tema-lamaran-intimate-linen',
    'Format ringkas untuk acara lamaran, pengajian, atau makan malam keluarga.',
    'Hanya memuat bagian yang relevan untuk acara skala kecil: tanggal, alamat, tautan peta, panduan parkir, serta konfirmasi jumlah tamu yang hadir.',
    199000,
    '/images/hero-detail.jpg',
    true,
    false,
    'undangan_digital'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/hero-detail.jpg', 'Nuansa linen hangat untuk undangan lamaran intimate', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Satu Acara', 'Cocok untuk lamaran atau pengajian satu sesi.', 199000, true),
      (v_pid, 'Dua Sesi', 'Dilengkapi jadwal terpisah untuk keluarga inti dan tamu umum.', 299000, true);
  end if;

  -- Undangan Digital 6
  v_pid := null;
  insert into public.products (category_id, name, slug, short_description, description, base_price, cover_image, is_active, is_featured, product_type)
  values (
    v_cat_undangan,
    'Tema Adat & Modern Dual Bahasa',
    'tema-adat-modern-dual-bahasa',
    'Pilihan Bahasa Indonesia dan Inggris dengan struktur informasi keluarga besar.',
    'Membantu tamu dari berbagai kota maupun luar negeri memahami susunan acara dengan mudah. Tersedia opsi teks pembuka adat maupun formal netral.',
    599000,
    '/images/cat-undangan.jpg',
    true,
    false,
    'undangan_digital'
  ) on conflict (slug) do nothing
  returning id into v_pid;
  if v_pid is not null then
    insert into public.product_images (product_id, image_url, alt_text, sort_order) values
      (v_pid, '/images/cat-undangan.jpg', 'Pratinjau undangan digital dua bahasa di layar ponsel', 1);
    insert into public.product_variants (product_id, name, description, price, is_active) values
      (v_pid, 'Dual Bahasa Standar', 'Indonesia dan Inggris dengan 2 kali revisi.', 599000, true),
      (v_pid, 'Dual Bahasa Prioritas', 'Termasuk halaman acara terpisah dan panduan hotel sekitar.', 799000, true);
  end if;
end $$;

-- Untuk mengangkat akun pertama menjadi admin, daftar dulu lewat /register,
-- lalu jalankan perintah ini di SQL Editor Supabase:
--
-- update public.profiles
-- set role = 'admin'
-- where id = (select id from auth.users where email = 'admin@email-anda.com');
