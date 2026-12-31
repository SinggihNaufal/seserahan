import { redirect } from "next/navigation";

export default function LegacyUndanganRedirect() {
  redirect("/produk?kategori=undangan-digital");
}
