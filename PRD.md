# PRODUCT REQUIREMENTS DOCUMENT (PRD)

## Wedding Atelier --- Katalog Seserahan & Undangan Digital

**Versi:** 1.0\
**Status:** Draft untuk pengembangan MVP\
**Stack:** Next.js App Router, TypeScript, Tailwind CSS, Supabase\
**Pembayaran:** QRIS simulasi (demo, bukan transaksi uang sungguhan)

------------------------------------------------------------------------

## 1. Ringkasan Produk

Wedding Atelier adalah website katalog dan pemesanan produk pernikahan
yang menyediakan dua lini utama:

1.  **Seserahan pernikahan:** paket hantaran, dekorasi box, perlengkapan
    isi seserahan, dan opsi custom.
2.  **Undangan digital:** produk undangan berbasis website dengan
    pilihan tema, paket fitur, dan detail layanan.

Pengunjung dapat menjelajahi halaman publik. Untuk membuka detail produk
atau melakukan tindakan pembelian, pengguna harus login atau mendaftar
terlebih dahulu. Setelah login, pengguna dapat memilih produk, mengisi
kebutuhan pesanan, melakukan checkout, dan menjalani simulasi pembayaran
QRIS. Seluruh pesanan tersimpan di Supabase dan muncul pada dashboard
admin.

Website bukan marketplace multi-vendor. Produk dikelola oleh satu bisnis
dan admin internal.

### 1.1 Tujuan

-   Menampilkan katalog produk pernikahan secara menarik dan mudah
    dijelajahi.
-   Mengubah kunjungan katalog menjadi pesanan yang tercatat.
-   Memastikan data checkout tersimpan dan dapat dipantau admin.
-   Menyediakan simulasi alur QRIS untuk demo/pengujian.
-   Menyediakan fondasi yang aman untuk integrasi pembayaran nyata di
    fase berikutnya.

### 1.2 Bukan tujuan MVP

-   Pembayaran QRIS sungguhan atau settlement dana.
-   Marketplace dengan banyak penjual.
-   Aplikasi mobile native.
-   Sistem produksi undangan digital otomatis yang kompleks, kecuali
    produk undangan hanya dicatat sebagai pesanan layanan.
-   Pengiriman/logistik otomatis.
-   Chat real-time.

------------------------------------------------------------------------

## 2. Pengguna dan Peran

### 2.1 Guest / Pengunjung

-   Melihat homepage, kategori, daftar produk, dan informasi bisnis.
-   Melihat kartu produk dan harga ringkas.
-   Saat menekan kartu/CTA produk, diarahkan ke login/register sebelum
    detail produk dapat dibuka.

### 2.2 Customer / User

-   Registrasi dan login.
-   Melihat detail produk setelah autentikasi.
-   Memilih varian/paket dan jumlah jika tersedia.
-   Mengisi form kebutuhan pesanan.
-   Checkout.
-   Melihat QRIS demo dan menjalankan simulasi pembayaran.
-   Melihat riwayat dan detail status pesanan.
-   Mengelola profil dasar.

### 2.3 Admin

-   Login melalui halaman admin.
-   Mengelola kategori dan produk.
-   Mengelola foto produk.
-   Melihat semua pesanan dan detail customer.
-   Memverifikasi atau mengubah status pesanan/pembayaran sesuai aturan
    demo.
-   Melihat ringkasan jumlah pesanan dan nilai pesanan.
-   Mengelola status ketersediaan produk.

**Aturan akses:** role admin tidak boleh ditentukan dari input form
publik. Role disimpan dan dikontrol melalui database/operasi
administratif yang terlindungi. Semua akses admin wajib diperiksa di
server dan didukung RLS.

------------------------------------------------------------------------

## 3. Ruang Lingkup Fitur

### 3.1 Public Website

#### Homepage

-   Header: logo, navigasi, tombol akun.
-   Hero section dengan pesan utama dan CTA menuju katalog.
-   Dua kategori utama: Seserahan dan Undangan Digital.
-   Produk unggulan.
-   Bagian keunggulan layanan.
-   Testimoni (konten statis pada MVP).
-   CTA konsultasi/WhatsApp (nomor bisnis di konfigurasi).
-   Footer: navigasi, kontak, sosial media, kebijakan.

#### Katalog

-   Halaman katalog seserahan.
-   Halaman katalog undangan digital.
-   Filter kategori/jenis bila data sudah tersedia.
-   Sorting: terbaru, harga terendah, harga tertinggi.
-   Search nama produk.
-   Pagination atau load more.
-   State: loading, empty, error.

#### Akses detail produk

-   Pengunjung dapat melihat ringkasan kartu.
-   Klik kartu, tombol "Lihat Detail", atau CTA pemesanan memeriksa
    sesi.
-   Jika belum login: redirect ke `/login?next=<path-detail>`.
-   Setelah login berhasil: kembali ke halaman detail yang diminta.
-   Jika sudah login: detail produk dapat dibuka.

### 3.2 Authentication

-   Register menggunakan email dan password.
-   Login menggunakan email dan password.
-   Logout.
-   Forgot/reset password melalui Supabase Auth.
-   Validasi form dan pesan error yang ramah.
-   Session dikelola dengan pola SSR Supabase yang sesuai versi library.
-   Proteksi route bukan hanya middleware/client redirect; server tetap
    memeriksa sesi dan role.

### 3.3 Product Detail

Informasi: - Nama, kategori, deskripsi. - Galeri gambar. - Harga mulai
dari atau harga paket. - Status tersedia/tidak tersedia. - Varian/paket
bila ada. - Catatan produk. - CTA "Pesan Sekarang".

Untuk produk undangan digital, field kebutuhan tambahan dapat mencakup
nama pasangan, tanggal acara, lokasi, pilihan paket, dan catatan. Untuk
seserahan, dapat mencakup tanggal kebutuhan, jenis paket, preferensi
warna, dan catatan custom. Field dibuat kondisional berdasarkan
kategori/jenis produk.

### 3.4 Checkout

MVP menggunakan **checkout langsung per produk** tanpa keranjang
multi-produk. Ini menjaga implementasi awal tetap sederhana. Keranjang
dapat ditambahkan setelah MVP.

Langkah: 1. User memilih paket/varian dan jumlah (jika relevan). 2. User
mengisi data pesanan. 3. Server mengambil ulang harga dan status produk
dari database. 4. Server menghitung total. 5. Server membuat order dan
order item dalam transaksi database yang konsisten. 6. User diarahkan ke
halaman pembayaran demo.

Data minimum: - Nama pemesan. - Nomor WhatsApp. - Email (dari akun,
dapat ditampilkan). - Produk/paket. - Jumlah. - Tanggal acara atau
tanggal kebutuhan (opsional/berdasarkan produk). - Catatan. - Alamat
hanya jika produk memerlukan pengiriman.

### 3.5 Pembayaran QRIS Demo

-   Halaman pembayaran menampilkan QRIS DEMO yang jelas diberi label
    "SIMULASI --- TIDAK DAPAT DIGUNAKAN UNTUK PEMBAYARAN".
-   Nominal dan nomor pesanan ditampilkan.
-   Tombol "Simulasikan pembayaran berhasil" hanya tersedia dalam
    lingkungan demo.
-   Aksi simulasi diproses di server, memeriksa pemilik order dan status
    order.
-   Status payment menjadi `paid_demo` atau status setara yang tidak
    dapat disalahartikan sebagai pembayaran sungguhan.
-   Order dapat menjadi `confirmed_demo` atau tetap `pending_admin`
    sesuai keputusan operasional.
-   Admin dapat melihat bahwa pembayaran berasal dari simulasi.
-   Jangan menerima klaim pembayaran dari query parameter atau perubahan
    state browser.

Opsional untuk demonstrasi verifikasi manual: - Upload bukti gambar
hanya jika memang diperlukan. - File dibatasi tipe/ukuran dan disimpan
di bucket privat. - Status menjadi `submitted_for_review`, bukan
otomatis paid. - Admin melakukan verifikasi manual.

### 3.6 Customer Dashboard

-   Ringkasan pesanan terbaru.
-   Riwayat pesanan.
-   Detail pesanan, item, total, status pembayaran, status pemrosesan.
-   Profil dan logout.

### 3.7 Admin Dashboard

-   Statistik: jumlah pesanan, pesanan menunggu, simulasi terbayar,
    pesanan diproses, selesai.
-   Tabel pesanan dengan pencarian/filter status/tanggal.
-   Detail pesanan dan informasi customer.
-   Ubah status pemrosesan dengan validasi transisi.
-   Tandai pembayaran manual hanya jika mode verifikasi manual
    diaktifkan.
-   CRUD produk dan kategori.
-   Upload/hapus gambar produk.
-   Toggle produk aktif/nonaktif.
-   Log aktivitas admin untuk aksi penting.

------------------------------------------------------------------------

## 4. Alur Utama

### 4.1 Guest ke detail produk

`Homepage/Katalog → Klik produk → Login/Register → Kembali ke detail produk`

### 4.2 Pemesanan

`Detail produk → Pilih paket → Form checkout → Review → Buat pesanan → QRIS demo → Simulasi pembayaran → Detail pesanan`

### 4.3 Admin

`Admin login → Dashboard → Daftar pesanan → Detail pesanan → Perbarui status → Customer melihat status terbaru`

------------------------------------------------------------------------

## 5. Status dan Aturan Bisnis

### 5.1 Status order

-   `pending_payment`: order dibuat, menunggu pembayaran.
-   `payment_submitted`: bukti pembayaran dikirim (jika fitur upload
    diaktifkan).
-   `confirmed`: pesanan diterima admin.
-   `in_progress`: sedang dikerjakan/disiapkan.
-   `ready`: siap dikirim/diterima.
-   `completed`: selesai.
-   `cancelled`: dibatalkan.

### 5.2 Status payment

-   `unpaid`
-   `paid_demo`
-   `submitted_for_review`
-   `paid_manual`
-   `failed`
-   `expired`
-   `refunded`

`paid_demo` harus selalu ditampilkan sebagai pembayaran simulasi, bukan
pembayaran sungguhan.

### 5.3 Aturan penting

-   Harga final diambil dari database di server.
-   Order menyimpan snapshot nama produk, harga, dan varian agar histori
    tidak berubah saat produk diedit.
-   Customer hanya dapat membaca order miliknya.
-   Admin dapat membaca seluruh order setelah otorisasi.
-   Produk nonaktif tidak dapat dipesan.
-   Order yang sudah dibayar/selesai tidak boleh dihapus secara fisik
    dari dashboard; gunakan status/arsip.
-   Semua perubahan status penting dicatat.

------------------------------------------------------------------------

## 6. Model Data Supabase

### 6.1 `profiles`

-   `id uuid primary key references auth.users(id)`
-   `full_name text`
-   `phone text`
-   `role text check (role in ('customer','admin')) default 'customer'`
-   `created_at timestamptz`
-   `updated_at timestamptz`

### 6.2 `categories`

-   `id uuid primary key`
-   `name text`
-   `slug text unique`
-   `description text`
-   `sort_order int`
-   `is_active boolean`
-   `created_at timestamptz`

### 6.3 `products`

-   `id uuid primary key`
-   `category_id uuid references categories(id)`
-   `name text`
-   `slug text unique`
-   `short_description text`
-   `description text`
-   `base_price numeric(12,2)`
-   `cover_image text`
-   `is_active boolean`
-   `is_featured boolean`
-   `product_type text`
-   `created_at timestamptz`
-   `updated_at timestamptz`

### 6.4 `product_images`

-   `id uuid primary key`
-   `product_id uuid references products(id) on delete cascade`
-   `image_url text`
-   `alt_text text`
-   `sort_order int`

### 6.5 `product_variants`

-   `id uuid primary key`
-   `product_id uuid references products(id) on delete cascade`
-   `name text`
-   `description text`
-   `price numeric(12,2)`
-   `is_active boolean`

### 6.6 `orders`

-   `id uuid primary key`
-   `order_number text unique`
-   `user_id uuid references profiles(id)`
-   `customer_name text`
-   `customer_email text`
-   `customer_phone text`
-   `event_date date null`
-   `shipping_address text null`
-   `customer_note text null`
-   `subtotal numeric(12,2)`
-   `total numeric(12,2)`
-   `order_status text`
-   `created_at timestamptz`
-   `updated_at timestamptz`

### 6.7 `order_items`

-   `id uuid primary key`
-   `order_id uuid references orders(id) on delete restrict`
-   `product_id uuid references products(id) on delete set null`
-   `variant_id uuid null`
-   `product_name_snapshot text`
-   `variant_name_snapshot text`
-   `unit_price numeric(12,2)`
-   `quantity int`
-   `line_total numeric(12,2)`
-   `custom_details jsonb`

### 6.8 `payments`

-   `id uuid primary key`
-   `order_id uuid references orders(id) on delete restrict`
-   `method text default 'qris_demo'`
-   `amount numeric(12,2)`
-   `payment_status text`
-   `is_demo boolean default true`
-   `proof_url text null`
-   `paid_at timestamptz null`
-   `created_at timestamptz`

### 6.9 `admin_logs`

-   `id uuid primary key`
-   `admin_id uuid references profiles(id)`
-   `action text`
-   `entity_type text`
-   `entity_id uuid`
-   `metadata jsonb`
-   `created_at timestamptz`

Gunakan migration SQL yang tersimpan di repository. Tambahkan index pada
`products.slug`, `products.category_id`, `orders.user_id`,
`orders.order_status`, `orders.created_at`, dan `payments.order_id`.

------------------------------------------------------------------------

## 7. Keamanan dan RLS

Aktifkan RLS pada semua tabel yang terekspos melalui Supabase API.

Prinsip policy: - `profiles`: customer membaca/mengubah profil sendiri;
role tidak dapat dinaikkan sendiri. Admin membaca sesuai kebutuhan. -
`categories` dan `products`: publik hanya membaca data aktif; mutasi
hanya admin. - `product_images` dan `product_variants`: publik membaca
data terkait produk aktif; mutasi hanya admin. - `orders`: customer
hanya SELECT order dengan `user_id = auth.uid()`; INSERT dilakukan
melalui server action/route yang tervalidasi; admin dapat membaca dan
mengubah melalui jalur server berotorisasi. - `order_items`: customer
hanya membaca item dari order miliknya; admin dapat membaca semua. -
`payments`: customer hanya membaca pembayaran milik order sendiri;
perubahan status hanya server/admin. - `admin_logs`: hanya admin yang
berwenang membaca; insert dilakukan server.

Jangan mengandalkan nilai role yang dikirim dari browser. Buat helper
server `requireUser()` dan `requireAdmin()` yang memverifikasi sesi dan
role dari sumber tepercaya. Gunakan Supabase service role hanya di
server dan hanya bila benar-benar diperlukan. Jangan mengirimkannya ke
client bundle.

Validasi semua input dengan Zod. Terapkan batas ukuran dan MIME type
upload. Hindari menampilkan stack trace atau pesan database mentah
kepada user.

------------------------------------------------------------------------

## 8. Halaman dan Route

### Public

-   `/` --- homepage
-   `/katalog/seserahan`
-   `/katalog/undangan-digital`
-   `/login`
-   `/register`
-   `/forgot-password`
-   `/auth/callback`

### Customer (protected)

-   `/produk/[slug]`
-   `/checkout/[slug]`
-   `/pembayaran/[orderNumber]`
-   `/akun`
-   `/akun/pesanan`
-   `/akun/pesanan/[orderNumber]`
-   `/akun/profil`

### Admin (admin-only)

-   `/admin`
-   `/admin/produk`
-   `/admin/produk/baru`
-   `/admin/produk/[id]/edit`
-   `/admin/kategori`
-   `/admin/pesanan`
-   `/admin/pesanan/[id]`
-   `/admin/pembayaran`
-   `/admin/pengguna`
-   `/admin/log-aktivitas`

------------------------------------------------------------------------

## 9. UX dan UI Requirements

-   Visual premium, editorial, hangat, dan romantis; bukan tampilan
    marketplace generik.
-   Desain terinspirasi nuansa botanical wedding: ivory, muted sage,
    dusty rose, dan charcoal.
-   Jangan menyalin komposisi, ilustrasi, ornamen, susunan konten, atau
    tipografi referensi secara identik.
-   Gunakan layout katalog modern dengan whitespace terukur, grid
    produk, foto besar, dan navigasi sederhana.
-   Responsif dari mobile 360px hingga desktop lebar.
-   Fokus keyboard, label form, kontras teks, alt text gambar.
-   Sediakan skeleton/loading, empty state, error state, toast, dan
    konfirmasi aksi destruktif.
-   Animasi halus dan tidak menghambat aksesibilitas.

------------------------------------------------------------------------

## 10. Non-Functional Requirements

-   Next.js App Router + TypeScript.
-   Server Components untuk halaman data yang tidak membutuhkan
    interaksi client.
-   Client Components hanya untuk interaksi.
-   Supabase SSR untuk autentikasi.
-   Data katalog dapat di-cache secara aman; data pesanan harus sesuai
    sesi terbaru.
-   SEO metadata untuk homepage, kategori, dan produk.
-   Optimasi gambar menggunakan `next/image`.
-   Validasi server-side untuk semua operasi penting.
-   Pagination pada daftar produk/pesanan.
-   Logging error tanpa membocorkan data pribadi.
-   Environment variables dikelola melalui `.env.local` dan platform
    deployment.

------------------------------------------------------------------------

## 11. Acceptance Criteria

### Katalog

-   Pengunjung dapat membuka homepage dan kategori.
-   Produk nonaktif tidak tampil di katalog publik.
-   Search/filter/sort berfungsi.
-   Kartu produk menampilkan gambar, nama, kategori, dan harga.

### Authentication

-   Guest yang klik produk diarahkan ke login.
-   Setelah login, user kembali ke produk yang dituju.
-   User tidak dapat membuka route admin.
-   User tidak dapat mengubah role sendiri.

### Checkout

-   User login dapat membuat pesanan.
-   Harga dihitung ulang dari database.
-   Order dan order item tersimpan.
-   Refresh halaman tidak menghilangkan pesanan.

### QRIS demo

-   Label demo terlihat jelas.
-   Tombol simulasi hanya berjalan di mode demo.
-   User tidak dapat mensimulasikan pembayaran order milik orang lain.
-   Status demo tercatat dengan jelas di admin.

### Admin

-   Admin dapat CRUD produk dan kategori.
-   Admin dapat melihat seluruh pesanan.
-   Admin dapat memperbarui status.
-   Perubahan status tercatat di log.
-   Customer hanya melihat pesanan miliknya.

------------------------------------------------------------------------

## 12. Tahapan Implementasi

1.  Bootstrap Next.js, TypeScript, Tailwind, linting, dan struktur
    folder.
2.  Setup Supabase project, environment, SSR client, migrations, schema,
    dan RLS.
3.  Bangun design system dan public layout.
4.  Bangun homepage dan katalog dengan data Supabase.
5.  Implementasi auth, callback, redirect, dan route guards.
6.  Implementasi detail produk dan varian.
7.  Implementasi checkout server-side dan order snapshot.
8.  Implementasi QRIS demo.
9.  Implementasi customer dashboard.
10. Implementasi admin dashboard dan CRUD.
11. Testing RLS, alur pesanan, responsivitas, aksesibilitas, dan
    deployment.

------------------------------------------------------------------------

## 13. Asumsi MVP yang Dipakai

Karena beberapa keputusan operasional belum ditentukan, dokumen ini
memakai asumsi: - Satu website dengan dua kategori utama, masing-masing
punya halaman katalog. - Klik produk mengharuskan login sebelum detail
terbuka. - Checkout langsung untuk satu produk/paket; belum ada cart. -
Satu admin utama. - QRIS demo menggunakan tombol simulasi berhasil;
upload bukti dapat ditambahkan sebagai opsi. - Produk undangan digital
dicatat sebagai pesanan jasa/paket, bukan langsung membuat website
undangan otomatis. - Nama "Wedding Atelier" hanya nama kerja dan dapat
diganti.

------------------------------------------------------------------------

## 14. Pengembangan Berikutnya

-   Keranjang multi-produk.
-   WhatsApp notification.
-   Integrasi payment gateway QRIS sungguhan.
-   Kupon/promo.
-   Review/testimoni dari customer.
-   Builder undangan digital dan subdomain/link undangan.
-   Pengaturan jadwal konsultasi.
-   Export invoice dan laporan.
