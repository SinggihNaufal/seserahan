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
    ctaLabel: "Lihat Hias dan Sewa Seserahan",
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
    ctaLabel: "Lihat Hias dan Sewa Seserahan",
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
    ctaLabel: "Lihat Hias dan Sewa Seserahan",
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
    ctaLabel: "Lihat Hias dan Sewa Seserahan",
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
    ctaLabel: "Lihat Hias dan Sewa Seserahan",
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
    eyebrow: "Hias di Lokasi · Sewa",
    title: "Hias dan Sewa Seserahan",
    summary: "Tim datang langsung ke lokasi Anda untuk merangkai dan menghias seserahan dengan box sewa.",
    accent: "deep-sage",
    rows: [
      { label: "Proses layanan", value: "Tim datang & hias langsung di tempat" },
      { label: "Status properti", value: "Sewa pakai 3 hari (bukan beli putus)" },
      { label: "Denda kerusakan", value: "Rp50.000 / unit (ringan atau sedang)" },
      { label: "Keterlambatan", value: "Rp25.000 / hari / set" },
      { label: "Data saat checkout", value: "Jadwal hias di lokasi, tgl kembali, alamat, pita" },
    ],
    ctaLabel: "Pilih Paket Seserahan ↗",
    ctaHref: "/produk?kategori=seserahan",
  },
  {
    id: "undangan-digital",
    eyebrow: "Link Web · Revisi Paket",
    title: "Undangan Digital",
    summary: "Pesan, isi data acara, terima link website jadi dari admin, lalu ajukan revisi sesuai paket.",
    accent: "clay",
    rows: [
      { label: "Alur pengerjaan", value: "Isi data -> Admin kirim link web jadi" },
      { label: "Revisi data & teks", value: "Sesuai kuota paket yang dipilih" },
      { label: "Masa aktif hosting", value: "Maksimal 1 tahun sejak publikasi" },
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
    question: "Bagaimana proses Hias dan Sewa Seserahan? Apakah saya harus datang ke studio?",
    answer:
      "Tidak perlu. Setelah pesanan dikonfirmasi, tim Serah.in datang langsung ke alamat Anda sesuai jadwal untuk merangkai dan menghias isi seserahan di tempat. Setelah acara selesai, box dan properti sewa dikembalikan sesuai tanggal pengembalian.",
  },
  {
    question: "Apakah kotak seserahan bisa dibeli putus?",
    answer:
      "Tidak. Seluruh box akrilik, nampan kayu, dan properti seserahan di Serah.in hanya tersedia dengan sistem sewa agar kualitas perawatan unit tetap seragam untuk setiap acara.",
  },
  {
    question: "Bagaimana cara menerima link Undangan Digital dan mengajukan revisi?",
    answer:
      "Setelah Anda memesan dan mengisi data acara saat checkout, tim admin mengerjakan undangan lalu mengirimkan link website yang sudah jadi langsung ke halaman Detail Pesanan Anda. Jika ada perubahan, Anda bisa mengajukan revisi sesuai kuota paket yang dipilih.",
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
];

export interface OrderStepItem {
  num: string;
  title: string;
  body: string;
  detail: string;
}

export const ORDER_STEPS: OrderStepItem[] = [
  {
    num: "01",
    title: "Pilih Paket & Isi Data",
    body: "Pilih paket hias dan sewa seserahan atau tema undangan digital, lalu lengkapi jadwal atau data acara saat checkout.",
    detail:
      "Untuk seserahan, isi jadwal hias di lokasi, alamat lengkap, dan tanggal pengembalian. Untuk undangan digital, isi data mempelai, jadwal akad/resepsi, dan tautan Google Maps.",
  },
  {
    num: "02",
    title: "Proses Sesuai Layanan",
    body: "Tim datang menghias langsung di lokasi Anda (seserahan), atau admin merakit lalu mengirim link website jadi (undangan digital).",
    detail:
      "Semua progres tercatat rapi di Detail Pesanan pada menu Keranjang dan Akun sehingga Anda selalu tahu tahap pengerjaan saat ini.",
  },
  {
    num: "03",
    title: "Konfirmasi Pesanan Selesai",
    body: "Setelah admin menyelesaikan seluruh layanan, klik Pesanan Selesai di akun Anda (otomatis selesai dalam 3 hari).",
    detail:
      "Untuk undangan digital, ajukan revisi sesuai kuota paket sebelum menutup pesanan. Untuk seserahan, pastikan pengembalian properti tercatat selesai bersama admin.",
  },
];

export const SESERAHAN_FLOW_STEPS: string[] = [
  "Pilih paket hias dan sewa seserahan, masukkan keranjang, lalu checkout.",
  "Isi alamat lengkap lokasi hias, tanggal tim datang menghias (biasanya H-1), dan tanggal pengembalian box.",
  "Selesaikan pembayaran QRIS dan tunggu admin mengonfirmasi pembayaran.",
  "Tim Serah.in datang langsung ke lokasi Anda untuk merangkai dan menghias seserahan di tempat.",
  "Setelah acara dan pengembalian properti beres, admin menandai selesai lalu Anda klik Pesanan Selesai (otomatis selesai dalam 3 hari).",
];

export const DIGITAL_FLOW_STEPS: string[] = [
  "Pilih tema dan paket undangan digital (kuota revisi mengikuti pilihan paket).",
  "Isi lengkap data mempelai, orang tua, jadwal akad/resepsi, alamat acara, dan link Google Maps saat checkout.",
  "Selesaikan pembayaran QRIS agar admin mulai mengerjakan website undangan Anda.",
  "Setelah selesai, admin mengirimkan link website undangan jadi dan melayani revisi sesuai kuota paket.",
  "Jika seluruh isi undangan sudah sesuai, klik Pesanan Selesai (otomatis selesai 3 hari setelah admin menandai selesai).",
];

export const RENTAL_CHECKLIST: string[] = [
  "Tanggal jadwal tim datang untuk menghias seserahan di lokasi (biasanya H-1 acara).",
  "Tanggal pengembalian box dan properti seserahan setelah acara (wajib diisi).",
  "Alamat lengkap rumah atau lokasi tempat tim datang menghias.",
  "Preferensi warna pita atau nuansa dekor (opsional).",
];

export const DIGITAL_CHECKLIST: string[] = [
  "Nama lengkap mempelai pria dan wanita beserta nama orang tua (opsional).",
  "Tanggal dan jam akad nikah serta resepsi (resepsi opsional).",
  "Alamat lengkap lokasi gedung atau rumah tempat acara berlangsung.",
  "Tautan lokasi Google Maps yang valid (diawali https://).",
  "Teks pembuka, kisah singkat, atau informasi amplop digital (opsional).",
];
