export type GalleryCategory = "semua" | "seserahan" | "undangan-digital";

export interface StudioGalleryItem {
  id: string;
  image: string;
  alt: string;
  title: string;
  category: "seserahan" | "undangan_digital";
  palette: string;
  materialNote: string;
  ctaLabel: string;
  ctaHref: string;
}

export const STUDIO_GALLERY_ITEMS: StudioGalleryItem[] = [
  {
    id: "sunlit-arch-box",
    image: "/images/hero-sunlit-arch.jpg",
    alt: "Box seserahan akrilik bening dengan bunga lili putih di dekat jendela lengkung terang",
    title: "Akrilik Cahaya Pagi",
    category: "seserahan",
    palette: "Ivory · Putih · Sage",
    materialNote: "Tutup akrilik bening tebal dengan tata bunga putih bersih untuk akad siang.",
    ctaLabel: "Lihat Sewa Seserahan",
    ctaHref: "/produk?kategori=seserahan",
  },
  {
    id: "ivory-oak-set",
    image: "/images/hero-seserahan.jpg",
    alt: "Rangkaian box seserahan kayu muda bernuansa ivory dan sage",
    title: "Seri Kayu & Sage",
    category: "seserahan",
    palette: "Oak Muda · Ivory · Sage",
    materialNote: "Nampan kayu seragam dengan pita kain natural untuk lamaran dan akad.",
    ctaLabel: "Lihat Sewa Seserahan",
    ctaHref: "/produk?kategori=seserahan",
  },
  {
    id: "acrylic-sage-ribbon",
    image: "/images/prod-seserahan-acrylic.jpg",
    alt: "Kotak seserahan akrilik dengan hiasan pita sage hijau lembut",
    title: "Detail Pita Sage",
    category: "seserahan",
    palette: "Bening · Sage · Champagne",
    materialNote: "Aksen pita satin tipis agar isi hantaran tetap menjadi pusat perhatian.",
    ctaLabel: "Lihat Sewa Seserahan",
    ctaHref: "/produk?kategori=seserahan",
  },
  {
    id: "teak-tray-rose",
    image: "/images/prod-seserahan-wood.jpg",
    alt: "Nampan kayu jati muda berhias pita dusty rose untuk hantaran",
    title: "Nampan Kayu Dusty Rose",
    category: "seserahan",
    palette: "Kayu Hangat · Dusty Rose",
    materialNote: "Cocok untuk konsep rumah tangga hangat dengan sentuhan warna tanah lembut.",
    ctaLabel: "Lihat Sewa Seserahan",
    ctaHref: "/produk?kategori=seserahan",
  },
  {
    id: "linen-three-boxes",
    image: "/images/cat-seserahan.jpg",
    alt: "Tiga kotak seserahan kaca dan kayu tertata rapi di atas kain linen",
    title: "Komposisi Set Hantaran",
    category: "seserahan",
    palette: "Linen · Kayu · Putih",
    materialNote: "Proporsi ketinggian bertingkat agar mudah difoto dan tertata saat serah terima.",
    ctaLabel: "Lihat Sewa Seserahan",
    ctaHref: "/produk?kategori=seserahan",
  },
  {
    id: "invitation-device-preview",
    image: "/images/cat-undangan.jpg",
    alt: "Tampilan tema undangan digital Serah.in di ponsel dan laptop di atas linen",
    title: "Undangan Lintas Perangkat",
    category: "undangan_digital",
    palette: "Ivory · Charcoal · Sage",
    materialNote: "Tata letak web ringan untuk layar ponsel tamu maupun desktop keluarga.",
    ctaLabel: "Buka Pratinjau Undangan",
    ctaHref: "/undangan/tema-daun-zaitun-editorial",
  },
  {
    id: "cotton-wax-detail",
    image: "/images/hero-detail.jpg",
    alt: "Detail kertas cotton ivory dengan segel wax dan ornamen daun kering",
    title: "Nuansa Kertas Cotton",
    category: "undangan_digital",
    palette: "Krem Cotton · Olive",
    materialNote: "Inspirasi tipografi serif editorial dan aksen botani halus pada tema digital.",
    ctaLabel: "Lihat Undangan Digital",
    ctaHref: "/produk?kategori=undangan-digital",
  },
  {
    id: "bridal-meadow-mood",
    image: "/images/feature-bridal-meadow.jpg",
    alt: "Suasana taman bunga putih cerah sebagai inspirasi palet pernikahan natural",
    title: "Palet Taman Botanical",
    category: "undangan_digital",
    palette: "Putih · Hijau Daun · Krem",
    materialNote: "Referensi warna terang dan tenang untuk perpaduan seserahan dan undangan.",
    ctaLabel: "Lihat Undangan Digital",
    ctaHref: "/produk?kategori=undangan-digital",
  },
];

export function filterGalleryItems(
  category: GalleryCategory,
  items: StudioGalleryItem[] = STUDIO_GALLERY_ITEMS
): StudioGalleryItem[] {
  if (category === "seserahan") {
    return items.filter((item) => item.category === "seserahan");
  }
  if (category === "undangan-digital") {
    return items.filter((item) => item.category === "undangan_digital");
  }
  return items;
}

export interface ServiceComparisonSpec {
  id: string;
  eyebrow: string;
  title: string;
  summary: string;
  accent: "deep-sage" | "clay";
  rows: { label: string; value: string }[];
  ctaLabel: string;
  ctaHref: string;
}

export const SERVICE_COMPARISON: ServiceComparisonSpec[] = [
  {
    id: "seserahan",
    eyebrow: "Khusus Sewa",
    title: "Sewa Seserahan",
    summary: "Pilihan box akrilik dan nampan kayu terawat dengan jadwal pengembalian tercatat.",
    accent: "deep-sage",
    rows: [
      { label: "Status layanan", value: "Sewa pakai (bukan beli putus)" },
      { label: "Masa sewa standar", value: "3 hari (ambil H-1, kembali sesuai jadwal)" },
      { label: "Denda kerusakan", value: "Rp50.000 / unit (ringan atau sedang)" },
      { label: "Keterlambatan", value: "Rp25.000 / hari / set" },
      { label: "Data saat checkout", value: "Tanggal ambil, kembali, alamat, warna pita" },
    ],
    ctaLabel: "Pilih Paket Seserahan ↗",
    ctaHref: "/produk?kategori=seserahan",
  },
  {
    id: "undangan-digital",
    eyebrow: "Website Undangan",
    title: "Undangan Digital",
    summary: "Tautan website siap dibagikan untuk keluarga dan tamu dari ponsel maupun desktop.",
    accent: "clay",
    rows: [
      { label: "Status layanan", value: "Layanan pembuatan & hosting web" },
      { label: "Masa aktif hosting", value: "Maksimal 1 tahun sejak publikasi" },
      { label: "Pratinjau tema", value: "Tersedia tautan contoh sebelum login" },
      { label: "Lokasi acara", value: "Tautan Google Maps tervalidasi saat checkout" },
      { label: "Data saat checkout", value: "Nama mempelai, orang tua, jadwal, alamat" },
    ],
    ctaLabel: "Pilih Tema Undangan ↗",
    ctaHref: "/produk?kategori=undangan-digital",
  },
];

export interface StudioFaqItem {
  question: string;
  answer: string;
}

export const STUDIO_FAQS: StudioFaqItem[] = [
  {
    question: "Apakah kotak seserahan bisa dibeli putus?",
    answer:
      "Tidak. Seluruh box akrilik, nampan kayu, dan properti seserahan di Serah.in hanya tersedia dengan sistem sewa agar kualitas perawatan unit tetap seragam untuk setiap acara.",
  },
  {
    question: "Berapa biaya denda jika unit seserahan rusak atau terlambat kembali?",
    answer:
      "Kerusakan ringan atau sedang dikenakan Rp50.000 per unit, sedangkan keterlambatan pengembalian Rp25.000 per hari per set. Jika barang hilang atau pecah total, penggantian dihitung sesuai harga unit.",
  },
  {
    question: "Berapa lama tautan undangan digital tetap aktif?",
    answer:
      "Masa aktif hosting undangan digital maksimal 1 tahun (12 bulan) sejak tanggal publikasi atau tanggal acara yang didaftarkan saat checkout.",
  },
  {
    question: "Apakah saya bisa melihat contoh tampilan undangan sebelum mendaftar akun?",
    answer:
      "Bisa. Klik tombol Tautan Undangan pada kartu tema di halaman Produk atau kunjungi halaman Galeri untuk membuka pratinjau langsung tanpa harus masuk akun terlebih dahulu.",
  },
  {
    question: "Bisakah saya checkout sebagian produk saja dari keranjang?",
    answer:
      "Bisa. Di halaman Keranjang tersedia kotak centang pada tiap produk dan tombol Pilih Semua. Hanya produk yang Anda centang yang masuk ke pesanan, sementara sisa produk tetap tersimpan di keranjang.",
  },
];

export const RENTAL_CHECKLIST: string[] = [
  "Tanggal mulai sewa atau rencana pengambilan unit (H-1 acara).",
  "Tanggal pengembalian box dan properti seserahan (wajib diisi).",
  "Alamat lengkap pengantaran atau keterangan ambil langsung di studio.",
  "Preferensi warna pita atau nuansa dekor (opsional).",
];

export const DIGITAL_CHECKLIST: string[] = [
  "Nama lengkap mempelai pria dan wanita beserta nama orang tua (opsional).",
  "Tanggal dan jam akad nikah serta resepsi (resepsi opsional).",
  "Alamat lengkap lokasi gedung atau rumah tempat acara berlangsung.",
  "Tautan lokasi Google Maps yang valid (diawali https://).",
  "Teks pembuka, kisah singkat, atau informasi amplop digital (opsional).",
];
