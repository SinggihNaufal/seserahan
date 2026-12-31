# DESIGN.md

## Wedding Atelier --- Visual & Interaction Design System

**Versi:** 1.0\
**Arah visual:** Botanical editorial, modern romantic, premium, warm
minimalism\
**Prinsip orisinalitas:** Referensi visual hanya digunakan untuk
memahami suasana botanical, warna lembut, dan kesan premium. Jangan
meniru layout vertikal, lengkungan bunga, ilustrasi lokasi, penempatan
teks, ornamen, atau komposisi referensi secara identik.

------------------------------------------------------------------------

## 1. Design Direction

Buat identitas visual yang terasa seperti studio kurasi pernikahan
modern: tenang, personal, berkelas, dan mudah digunakan. Website harus
terlihat seperti brand boutique, bukan template toko online umum.

### Kata kunci

-   Botanical editorial
-   Contemporary wedding
-   Soft luxury
-   Warm minimalism
-   Curated product gallery
-   Natural texture
-   Clear commerce UX

### Pembeda dari gambar referensi

1.  Gunakan komposisi website horizontal/berbasis section, bukan satu
    poster undangan panjang.
2.  Hero homepage memakai split layout: copy di kiri dan foto
    produk/kolase editorial di kanan.
3.  Gunakan botanical sebagai aksen kecil di sudut atau sebagai tekstur
    latar, bukan bingkai tanaman melingkar.
4.  Gunakan foto produk seserahan dan mockup undangan sebagai fokus
    katalog.
5.  Pakai kombinasi serif modern untuk heading dan sans-serif bersih
    untuk UI.
6.  Hindari menyalin ilustrasi anggrek, pemandangan Lake Como, susunan
    timeline, dan ornamen garis dari referensi.
7.  Buat ikon, pola, ilustrasi, dan aset foto sendiri atau gunakan aset
    berlisensi.

------------------------------------------------------------------------

## 2. Color System

  Token                  Hex         Penggunaan
  ---------------------- ----------- ----------------------------
  `--color-ivory`        `#F7F4EC`   Latar utama
  `--color-paper`        `#FFFEFA`   Surface/card
  `--color-sage`         `#87917A`   Aksen utama
  `--color-deep-sage`    `#58634F`   Tombol utama/heading aksen
  `--color-dusty-rose`   `#C99A92`   Aksen sekunder
  `--color-clay`         `#A96F63`   Highlight kecil
  `--color-charcoal`     `#292B27`   Teks utama
  `--color-muted`        `#77796F`   Teks sekunder
  `--color-border`       `#E6E1D6`   Border
  `--color-success`      `#47765B`   Status sukses
  `--color-warning`      `#A87535`   Status menunggu
  `--color-danger`       `#A34F4B`   Status gagal

### Aturan warna

-   Latar ivory/paper dominan.
-   Deep sage dipakai untuk CTA utama dan elemen aktif.
-   Dusty rose hanya sebagai aksen, bukan warna teks kecil di atas
    ivory.
-   Hindari teks abu-abu terlalu pucat.
-   Pastikan kontras tombol dan teks memenuhi aksesibilitas.

------------------------------------------------------------------------

## 3. Typography

Gunakan font yang tersedia dan dapat di-load secara legal melalui
`next/font/google` atau file font berlisensi.

-   **Display / Heading:** `Cormorant Garamond` atau `DM Serif Display`.
-   **Body / UI:** `DM Sans` atau `Manrope`.
-   **Eyebrow / Label:** DM Sans, uppercase, letter spacing 0.12em.

### Skala

  Token          Ukuran desktop Penggunaan
  ------------ ---------------- --------------------
  Display XL           64--76px Hero headline
  H1                   48--56px Judul halaman
  H2                   36--42px Judul section
  H3                   24--28px Judul card/section
  Body large               18px Lead paragraph
  Body                     16px Konten utama
  Small                    14px Metadata
  Caption                  12px Label dan helper

Mobile: - Display: 42--48px. - H1: 36--42px. - H2: 30--34px. - Body:
15--16px.

Gunakan heading serif secara selektif. Navigasi, tombol, label, harga,
dan form memakai sans-serif.

------------------------------------------------------------------------

## 4. Layout & Spacing

-   Max content width: `1200px`.
-   Wide editorial section: `1320px`.
-   Page gutter desktop: `48px`; tablet: `32px`; mobile: `20px`.
-   Section vertical spacing desktop: `96–120px`; mobile: `56–72px`.
-   Grid katalog desktop: 3 kolom; tablet: 2 kolom; mobile: 1 atau 2
    kolom sesuai lebar.
-   Radius card: `18px`.
-   Radius button: `999px` untuk CTA utama; `12px` untuk kontrol.
-   Border tipis `1px solid var(--color-border)`.
-   Shadow sangat lembut; hindari card shadow yang berat.

### Grid

Gunakan CSS grid dengan gap 24--28px desktop dan 14--16px mobile. Foto
produk memiliki rasio konsisten (4:5 atau 3:4). Jangan membuat tinggi
card berbeda tanpa alasan.

------------------------------------------------------------------------

## 5. Component Design

### 5.1 Header

-   Background paper dengan transparansi ringan.
-   Logo wordmark kiri.
-   Navigasi: Beranda, Seserahan, Undangan Digital, Tentang.
-   Aksi kanan: Masuk / ikon akun.
-   Sticky saat scroll, tinggi sekitar 76px desktop dan 64px mobile.
-   Mobile memakai menu drawer yang jelas dan dapat ditutup dengan
    Escape.

### 5.2 Hero Homepage

**Layout desktop:** dua kolom 48/52. - Kiri: eyebrow "A CURATED WEDDING
COLLECTION", headline editorial, deskripsi singkat, dua CTA. - Kanan:
kolase foto editorial dengan 1 gambar utama dan 1 inset kecil; gunakan
foto produk original. - Latar ivory dengan bentuk geometris lembut atau
tekstur kertas tipis. - Hindari frame bunga melingkar seperti referensi.

**Copy contoh:** Headline: "Every Detail, Made Meaningful." Subheadline:
"Temukan sentuhan istimewa untuk merayakan hari yang paling berarti."
CTA: "Jelajahi Seserahan" dan "Temukan Undangan".

### 5.3 Category Feature

Dua feature panel besar: - Seserahan: foto komposisi hantaran modern. -
Undangan Digital: mockup ponsel/laptop menampilkan contoh undangan. -
Setiap panel memiliki judul, deskripsi singkat, dan CTA. - Panel tidak
harus simetris; gunakan editorial staggered layout.

### 5.4 Product Card

-   Gambar 4:5 dengan `object-fit: cover`.
-   Badge kategori atau "Pilihan Favorit" bila relevan.
-   Nama produk maksimal 2 baris.
-   Deskripsi pendek maksimal 2 baris.
-   Harga / "Mulai dari".
-   CTA "Lihat Detail".
-   Hover: image scale 1.025, border sedikit lebih tegas, transisi
    220ms.
-   Klik produk memeriksa login; jika guest, redirect login dengan
    parameter `next`.

### 5.5 Product Detail

Desktop: - Galeri di kiri (sekitar 55%). - Informasi produk di kanan
(45%), sticky hanya jika tidak mengganggu. - Nama, kategori, harga,
deskripsi, pilihan paket/varian, input jumlah bila relevan, catatan,
CTA. Mobile: - Galeri di atas, ringkasan dan opsi di bawah. - CTA dapat
memakai sticky bottom bar dengan ruang aman untuk navigasi perangkat.

### 5.6 Auth Pages

-   Background ivory.
-   Form dalam surface paper.
-   Logo kecil dan heading jelas.
-   Login: email, password, toggle tampilkan password, lupa password,
    CTA masuk, link daftar.
-   Register: nama, email, nomor WhatsApp (opsional sesuai kebutuhan),
    password, konfirmasi password, persetujuan kebijakan.
-   Jangan memakai gambar dekoratif yang mengganggu fokus.
-   Pesan error berada dekat field terkait.

### 5.7 Checkout

-   Step indicator: `Detail Pesanan → Konfirmasi → Pembayaran`.
-   Ringkasan produk dan harga selalu terlihat.
-   Form dikelompokkan dalam card sederhana.
-   Tampilkan total dengan jelas.
-   CTA "Buat Pesanan".
-   Informasi bahwa pesanan belum dibayar sampai proses demo dilakukan.
-   Untuk produk undangan digital, tampilkan field kebutuhan acara;
    untuk seserahan tampilkan field kebutuhan paket/pengiriman.

### 5.8 QRIS Demo

-   Gunakan panel tengah dengan nomor order dan nominal.
-   QR code demo memiliki label besar: "QRIS DEMO --- SIMULASI".
-   Tambahkan keterangan: "Kode ini hanya untuk demonstrasi dan tidak
    memproses pembayaran."
-   CTA: "Simulasikan Pembayaran Berhasil".
-   Setelah sukses, tampilkan status "Simulasi berhasil" dan badge
    `DEMO`.
-   Jangan memakai desain yang membuat QRIS demo tampak sebagai QR
    pembayaran aktif.

### 5.9 Customer Dashboard

-   Sidebar desktop / tab navigation mobile.
-   Ringkasan pesanan.
-   Riwayat pesanan dalam list/table.
-   Status sebagai badge.
-   Detail order menampilkan snapshot produk, total, tanggal, status,
    dan catatan.

### 5.10 Admin Dashboard

-   Sidebar deep sage/charcoal atau paper dengan active indicator sage.
-   Header menampilkan judul halaman dan profil admin.
-   KPI cards: total pesanan, menunggu pembayaran, paid demo, sedang
    diproses.
-   Tabel pesanan responsif; pada mobile berubah menjadi cards.
-   Filter status, pencarian order number/nama, filter rentang tanggal.
-   Aksi penting memakai confirmation dialog.
-   Status demo harus jelas dan tidak tercampur dengan pembayaran real.

------------------------------------------------------------------------

## 6. Interaction & Motion

-   Durasi transisi umum: 160--240ms.
-   Easing: `cubic-bezier(0.2, 0.7, 0.2, 1)`.
-   Hover card: scale gambar maksimum 1.025.
-   Button: perubahan warna dan sedikit translateY(-1px), tanpa bounce
    berlebihan.
-   Page transition tidak wajib.
-   Gunakan `prefers-reduced-motion`.
-   Focus ring terlihat jelas.
-   Drawer, modal, dropdown mendukung keyboard dan fokus.

### Feedback states

-   Loading: skeleton card dan inline spinner.
-   Empty: ilustrasi sederhana + CTA.
-   Error: pesan yang menjelaskan tindakan berikutnya.
-   Success: toast dan status visual.
-   Destructive action: dialog konfirmasi.

------------------------------------------------------------------------

## 7. Responsive Behavior

### Desktop ≥ 1024px

-   Header horizontal.
-   Hero dua kolom.
-   Katalog tiga kolom.
-   Admin dengan sidebar tetap.

### Tablet 768--1023px

-   Hero dua kolom yang lebih rapat atau stacked bila perlu.
-   Katalog dua kolom.
-   Admin sidebar dapat diperkecil.

### Mobile \< 768px

-   Header ringkas dengan drawer.
-   Hero stacked; headline tidak terlalu panjang.
-   Katalog dua kolom pada lebar memadai, satu kolom pada layar kecil.
-   Detail produk stacked.
-   Checkout satu kolom.
-   Tabel admin berubah menjadi list cards.
-   Semua target sentuh minimal sekitar 44×44px.
-   Tidak ada horizontal overflow.

------------------------------------------------------------------------

## 8. Accessibility

-   Semantic HTML: header, nav, main, section, footer.
-   Satu H1 utama per halaman.
-   Semua input memiliki label.
-   Alt text deskriptif pada foto produk.
-   Kontras warna teks memenuhi WCAG AA bila memungkinkan.
-   Focus visible untuk keyboard.
-   Modal mengelola focus dan Escape.
-   Status tidak hanya dibedakan melalui warna; sertakan teks.
-   QRIS demo diberi peringatan teks yang terbaca.

------------------------------------------------------------------------

## 9. Content & Imagery Direction

### Seserahan

-   Foto editorial dengan cahaya natural.
-   Komposisi hantaran yang nyata dan detail material.
-   Latar linen, kayu terang, atau stone.
-   Hindari stok foto yang tidak merepresentasikan produk sebenarnya.

### Undangan digital

-   Tampilkan mockup layar ponsel dan desktop.
-   Setiap tema memiliki identitas visual berbeda.
-   Contoh konten undangan harus fiktif dan diberi label demo.
-   Jangan menampilkan data pribadi pasangan nyata tanpa izin.

### Botanical accents

-   Gunakan daun tipis, tekstur emboss, atau ilustrasi botanical
    abstrak.
-   Batasi aksen dekoratif pada area tertentu.
-   Jangan memakai ulang ilustrasi bunga atau pemandangan dari gambar
    referensi.

------------------------------------------------------------------------

## 10. Tailwind Implementation Notes

Buat design tokens sebagai CSS variables pada `globals.css`, lalu
mapping ke Tailwind theme sesuai versi Tailwind yang digunakan. Jangan
menaburkan nilai hex acak di banyak komponen.

Contoh token CSS:

``` css
:root {
  --color-ivory: #F7F4EC;
  --color-paper: #FFFEFA;
  --color-sage: #87917A;
  --color-deep-sage: #58634F;
  --color-dusty-rose: #C99A92;
  --color-charcoal: #292B27;
  --color-muted: #77796F;
  --color-border: #E6E1D6;
  --radius-card: 18px;
}
```

Utility/component classes yang disarankan: - `.page-container` -
`.section-padding` - `.eyebrow` - `.editorial-heading` -
`.product-card` - `.button-primary` - `.button-secondary` -
`.form-field` - `.status-badge`

Gunakan komponen reusable: - `SiteHeader` - `SiteFooter` -
`HeroSection` - `CategoryFeature` - `ProductCard` - `ProductGrid` -
`ProductGallery` - `AuthForm` - `CheckoutSummary` - `OrderStatusBadge` -
`AdminSidebar` - `AdminDataTable` - `ConfirmDialog` - `EmptyState` -
`LoadingSkeleton`

------------------------------------------------------------------------

## 11. Page-by-Page Visual Specification

### Homepage `/`

1.  Header.
2.  Hero split layout.
3.  Dua category feature panels.
4.  Featured products.
5.  Brand story/benefit strip.
6.  How ordering works (3 langkah).
7.  Testimonial section.
8.  CTA consultation.
9.  Footer.

### Katalog Seserahan

1.  Breadcrumb.
2.  Editorial title dan intro.
3.  Filter/search/sort.
4.  Product grid.
5.  Pagination.
6.  CTA konsultasi.

### Katalog Undangan Digital

1.  Breadcrumb.
2.  Title dan intro.
3.  Filter tema/paket.
4.  Grid mockup undangan.
5.  Pagination.

### Detail Produk

1.  Breadcrumb.
2.  Galeri.
3.  Informasi produk dan harga.
4.  Paket/varian.
5.  Deskripsi dan spesifikasi.
6.  CTA pesan.
7.  Produk terkait.

### Login/Register

1.  Brand mark.
2.  Form.
3.  Link antar halaman auth.
4.  Helper text dan error states.

### Checkout

1.  Breadcrumb/stepper.
2.  Form kebutuhan pesanan.
3.  Ringkasan produk.
4.  Total.
5.  CTA buat pesanan.

### Pembayaran Demo

1.  Order number.
2.  Total.
3.  QRIS demo dengan watermark.
4.  Penjelasan simulasi.
5.  CTA simulasi.
6.  Status hasil simulasi.

### Customer Account

1.  Header akun.
2.  Ringkasan.
3.  Daftar pesanan.
4.  Detail pesanan.
5.  Profil.

### Admin

1.  Sidebar.
2.  Topbar.
3.  KPI cards.
4.  Order table/list.
5.  Product management.
6.  Category management.
7.  Payment view.
8.  User list.
9.  Activity log.

------------------------------------------------------------------------

## 12. Quality Checklist

-   [ ] Tidak meniru komposisi referensi secara langsung.
-   [ ] Warna dan tipografi konsisten.
-   [ ] Homepage punya identitas visual yang kuat.
-   [ ] Foto produk memakai rasio konsisten.
-   [ ] Semua halaman responsif.
-   [ ] State loading, empty, error, success tersedia.
-   [ ] Form memiliki label dan validasi.
-   [ ] CTA mudah ditemukan.
-   [ ] Guest diarahkan ke login saat klik produk.
-   [ ] Status pembayaran demo tidak menyerupai transaksi real.
-   [ ] Admin dashboard terbaca pada desktop dan mobile.
-   [ ] Tidak ada horizontal overflow.
-   [ ] Fokus keyboard terlihat.
-   [ ] Aset visual memiliki hak penggunaan yang sesuai.

------------------------------------------------------------------------

## 13. Prompt Visual untuk AI Coding Agent

Bangun UI website Wedding Atelier berdasarkan PRD.md dan DESIGN.md ini.
Implementasikan desain botanical editorial yang modern, hangat, dan
premium dengan palet ivory, sage, dusty rose, dan charcoal. Gunakan
layout split hero, editorial category panels, product cards dengan rasio
gambar konsisten, serta dashboard admin yang rapi. Gambar referensi
hanya menjadi inspirasi suasana botanical dan soft luxury; jangan
menyalin susunan, ilustrasi, bentuk frame, teks, atau komposisi
spesifiknya. Prioritaskan responsive design, aksesibilitas, konsistensi
komponen, dan UX checkout yang jelas. Jangan membuat tombol palsu:
setiap aksi harus terhubung ke alur yang ditentukan dalam PRD. QRIS
harus ditandai DEMO dan tidak boleh dianggap pembayaran sungguhan.
