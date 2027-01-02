export type GalleryCategory = "semua" | "seserahan" | "undangan-digital";

export interface StudioGalleryItem {
  id: string;
  image: string;
  alt: string;
  title: string;
  category: "seserahan" | "undangan_digital";
  palette: string;
  materials: string;
  tools: string;
  extraNote: string;
  materialNote: string;
  filterKey: string;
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
    materials: "Akrilik bening 3mm, alas kayu oak terang, bunga lili putih, pita satin ivory",
    tools: "Box akrilik tutup penuh, penyangga lipatan kain, pin kain non-bekas, kartu label nama",
    extraNote: "Cocok untuk akad siang terang; tim datang merangkai langsung di lokasi.",
    materialNote: "Tutup akrilik bening tebal dengan tata bunga putih bersih untuk akad siang.",
    filterKey: "akrilik",
    ctaLabel: "Lihat Produk Box Akrilik",
    ctaHref: "/produk?kategori=seserahan&filter=akrilik",
  },
  {
    id: "ivory-oak-set",
    image: "/images/hero-seserahan.jpg",
    alt: "Rangkaian box seserahan kayu muda bernuansa ivory dan sage",
    title: "Seri Kayu & Sage",
    category: "seserahan",
    palette: "Oak Muda · Ivory · Sage",
    materials: "Nampan kayu oak finishing matte, kain linen ivory, pita satin sage, daun zaitun kering",
    tools: "Set nampan kayu seragam, busa penahan botol parfum, penyangga mukena/kain, perekat aman",
    extraNote: "Nuansa hangat dan rapi untuk acara lamaran maupun akad keluarga.",
    materialNote: "Nampan kayu seragam dengan pita kain natural untuk lamaran dan akad.",
    filterKey: "kayu",
    ctaLabel: "Lihat Produk Nampan Kayu",
    ctaHref: "/produk?kategori=seserahan&filter=kayu",
  },
  {
    id: "acrylic-sage-ribbon",
    image: "/images/prod-seserahan-acrylic.jpg",
    alt: "Kotak seserahan akrilik dengan hiasan pita sage hijau lembut",
    title: "Detail Pita Sage",
    category: "seserahan",
    palette: "Bening · Sage · Champagne",
    materials: "Akrilik bening sudut tipis, pita satin sage, aksen daun kering & kertas cotton",
    tools: "Penyangga lipatan mukena & sajadah, alas kain tipis, pengikat transparan, label pasangan",
    extraNote: "Fokus menonjolkan hantaran perlengkapan ibadah agar tetap tegak selama prosesi.",
    materialNote: "Aksen pita satin tipis agar isi hantaran tetap menjadi pusat perhatian.",
    filterKey: "ibadah",
    ctaLabel: "Lihat Produk Perlengkapan Ibadah",
    ctaHref: "/produk?kategori=seserahan&filter=ibadah",
  },
  {
    id: "teak-tray-rose",
    image: "/images/prod-seserahan-wood.jpg",
    alt: "Nampan kayu jati muda berhias pita dusty rose untuk hantaran",
    title: "Nampan Kayu Dusty Rose",
    category: "seserahan",
    palette: "Kayu Hangat · Dusty Rose",
    materials: "Kayu jati muda pelindung matte, pita dusty rose, rangkaian kering lunaria",
    tools: "Nampan kayu tepi tinggi, kain alas pelapis ivory, penyangga kotak perhiasan, kartu pesan",
    extraNote: "Cocok untuk konsep rumah tangga hangat dengan palet warna tanah lembut.",
    materialNote: "Cocok untuk konsep rumah tangga hangat dengan sentuhan warna tanah lembut.",
    filterKey: "kayu",
    ctaLabel: "Lihat Produk Nampan Kayu",
    ctaHref: "/produk?kategori=seserahan&filter=kayu",
  },
  {
    id: "linen-three-boxes",
    image: "/images/cat-seserahan.jpg",
    alt: "Tiga kotak seserahan kaca dan kayu tertata rapi di atas kain linen",
    title: "Komposisi Set Hantaran",
    category: "seserahan",
    palette: "Linen · Kayu · Putih",
    materials: "Wadah kaca berbingkai tipis, kain linen tebal ivory, nampan kayu natural",
    tools: "Set box kaca bertingkat, bantalan penopang skincare & sepatu, pin penata kain, tag nama",
    extraNote: "Proporsi ketinggian bertingkat agar mudah difoto dan tertata saat serah terima.",
    materialNote: "Proporsi ketinggian bertingkat agar mudah difoto dan tertata saat serah terima.",
    filterKey: "kaca-linen",
    ctaLabel: "Lihat Produk Kaca & Linen",
    ctaHref: "/produk?kategori=seserahan&filter=kaca-linen",
  },
  {
    id: "invitation-device-preview",
    image: "/images/cat-undangan.jpg",
    alt: "Tampilan tema undangan digital Serah.in di ponsel dan laptop di atas linen",
    title: "Undangan Lintas Perangkat",
    category: "undangan_digital",
    palette: "Ivory · Charcoal · Sage",
    materials: "Tipografi serif editorial, palet ivory & charcoal, ornamen daun zaitun SVG ringan",
    tools: "Halaman responsif ponsel & desktop, peta Google Maps, RSVP online, buku ucapan, amplop digital",
    extraNote:
      "Masa aktif hosting maksimal 1 tahun. Maksimal 3 kali revisi gratis, selanjutnya Rp25.000 per revisi via invoice QRIS.",
    materialNote: "Tata letak web ringan untuk layar ponsel tamu maupun desktop keluarga.",
    filterKey: "editorial",
    ctaLabel: "Lihat Produk Editorial & Zaitun",
    ctaHref: "/produk?kategori=undangan-digital&filter=editorial",
  },
  {
    id: "cotton-wax-detail",
    image: "/images/hero-detail.jpg",
    alt: "Detail kertas cotton ivory dengan segel wax dan ornamen daun kering",
    title: "Nuansa Kertas Cotton",
    category: "undangan_digital",
    palette: "Krem Cotton · Olive",
    materials: "Latar kertas cotton krem hangat, garis pembatas tipis, kontras teks mudah dibaca",
    tools: "Jadwal akad & resepsi, tautan kalender, daftar nama tamu khusus, peta lokasi, galeri foto",
    extraNote: "Tampilan tenang tanpa animasi berlebihan, nyaman dibuka tamu lintas usia.",
    materialNote: "Inspirasi tipografi serif editorial dan aksen botani halus pada tema digital.",
    filterKey: "minimalis",
    ctaLabel: "Lihat Produk Minimalis Cotton",
    ctaHref: "/produk?kategori=undangan-digital&filter=minimalis",
  },
  {
    id: "bridal-meadow-mood",
    image: "/images/feature-bridal-meadow.jpg",
    alt: "Suasana taman bunga putih cerah sebagai inspirasi palet pernikahan natural",
    title: "Palet Taman Botanical",
    category: "undangan_digital",
    palette: "Putih · Hijau Daun · Krem",
    materials: "Palet taman putih, hijau daun sage, sentuhan dusty rose & clay lembut",
    tools: "Hitung mundur acara, kisah singkat pasangan, panduan dress code, RSVP, galeri prewedding",
    extraNote: "Ideal untuk resepsi taman atau acara sore yang serasi dengan warna pita seserahan.",
    materialNote: "Referensi warna terang dan tenang untuk perpaduan seserahan dan undangan.",
    filterKey: "botanical-rose",
    ctaLabel: "Lihat Produk Dusty Rose & Taman",
    ctaHref: "/produk?kategori=undangan-digital&filter=botanical-rose",
  },
];

export function filterGalleryItems(
  category: GalleryCategory,
  items: StudioGalleryItem[] = STUDIO_GALLERY_ITEMS,
  filterKey?: string
): StudioGalleryItem[] {
  const byCategory =
    category === "seserahan"
      ? items.filter((item) => item.category === "seserahan")
      : category === "undangan-digital"
        ? items.filter((item) => item.category === "undangan_digital")
        : items;

  const cleanFilter = (filterKey ?? "").trim().toLowerCase();
  if (!cleanFilter) return byCategory;
  return byCategory.filter((item) => item.filterKey === cleanFilter);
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
      { label: "Revisi data & teks", value: "Maksimal 3x gratis, lalu Rp25.000 / revisi" },
      { label: "Masa aktif hosting", value: "Maksimal 1 tahun sejak publikasi" },
      { label: "Lokasi acara", value: "2 lokasi (akad & resepsi) + Google Maps" },
      { label: "Data saat checkout", value: "Mempelai, orang tua, jadwal, lokasi, IG (opsional)" },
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
      "Setelah Anda memesan dan mengisi data acara saat checkout, tim admin mengerjakan undangan lalu mengirimkan link website yang sudah jadi langsung ke halaman Detail Pesanan Anda. Jika ada perubahan, tersedia maksimal 3 kali revisi gratis untuk semua produk. Revisi tambahan berikutnya dikenakan biaya Rp25.000 per revisi melalui invoice QRIS sebelum pengerjaan.",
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
      "Untuk undangan digital, ajukan revisi gratis maksimal 3 kali (selanjutnya Rp25.000 per revisi via invoice QRIS) sebelum menutup pesanan. Untuk seserahan, pastikan pengembalian properti tercatat selesai bersama admin.",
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
  "Pilih tema dan paket undangan digital (semua produk mendapat maksimal 3 kali revisi gratis).",
  "Isi lengkap data mempelai, orang tua, jadwal akad & resepsi, 2 lokasi acara beserta link Google Maps, dan Instagram (opsional).",
  "Selesaikan pembayaran QRIS agar admin mulai mengerjakan website undangan Anda.",
  "Setelah selesai, admin mengirimkan link website undangan jadi. Maksimal 3 kali revisi gratis; revisi tambahan dikenakan Rp25.000 per revisi via invoice QRIS sebelum pengerjaan.",
  "Jika seluruh isi undangan sudah sesuai, klik Pesanan Selesai (otomatis selesai 3 hari setelah admin menandai selesai).",
];

export const RENTAL_CHECKLIST: string[] = [
  "Tanggal jadwal tim datang untuk menghias seserahan di lokasi (biasanya H-1 acara).",
  "Tanggal pengembalian box dan properti seserahan setelah acara (wajib diisi).",
  "Alamat lengkap rumah atau lokasi tempat tim datang menghias.",
  "Preferensi warna pita atau nuansa dekor (opsional).",
];

export const DIGITAL_CHECKLIST: string[] = [
  "Nama lengkap mempelai pria dan wanita beserta nama orang tua (wajib).",
  "Tanggal dan jam akad nikah serta resepsi pernikahan (wajib).",
  "Alamat lengkap lokasi akad nikah dan lokasi resepsi pernikahan.",
  "Tautan lokasi Google Maps untuk akad dan resepsi (diawali https://).",
  "Nama Instagram mempelai pria dan wanita (opsional).",
  "Teks pembuka, kisah singkat, atau informasi amplop digital (opsional).",
];
