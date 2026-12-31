import { redirect } from "next/navigation";

export default function LegacySeserahanRedirect() {
  redirect("/produk?kategori=seserahan");
}
