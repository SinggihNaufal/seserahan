import { redirect } from "next/navigation";

// Unified checkout runs through the cart flow so rental return dates, terms consent, and digital invitation details apply consistently.
export default async function LegacySingleCheckoutRedirect({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/produk/${slug}`);
}
