# Wedding Atelier (MVP)

Website katalog dan pemesanan produk pernikahan (Seserahan & Undangan Digital) berbasis Next.js 16 App Router (menggunakan `src/proxy.ts`), TypeScript, Tailwind CSS v4, dan Supabase.

## Menjalankan Secara Lokal

1. Salin `.env.example` menjadi `.env.local` lalu isi konfigurasi Supabase:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (hanya dipakai di server, jangan kirim ke client)
   - `NEXT_PUBLIC_SITE_URL` (default `http://localhost:3000`)
   - `DEMO_PAYMENT_ENABLED=true` dan `NEXT_PUBLIC_DEMO_PAYMENT_ENABLED=true`
   - `NEXT_PUBLIC_BUSINESS_NAME` dan `NEXT_PUBLIC_WHATSAPP_NUMBER`

2. Jalankan migrasi SQL secara berurutan di SQL Editor Supabase:
   1. `supabase/migrations/0001_initial_schema.sql`
   2. `supabase/migrations/0002_rls_policies.sql`
   3. `supabase/migrations/0003_seed_data.sql`
   4. `supabase/migrations/0004_cart_rental_terms.sql` (keranjang multi-produk, ketentuan sewa/digital, tanggal pengembalian & denda)
   5. `supabase/migrations/0005_invitation_preview_and_details.sql` (kolom `preview_url` tautan pratinjau undangan digital)

3. Untuk mengangkat akun admin pertama, daftar dulu lewat `/register`, lalu jalankan di SQL Editor Supabase:
   ```sql
   update public.profiles
   set role = 'admin'
   where id = (select id from auth.users where email = 'admin@email-anda.com');
   ```

4. Jalankan perintah berikut:
   ```bash
   npm install
   npm run dev
   ```

## Verifikasi

```bash
npm test
npm run typecheck
npm run lint
npm run build
```

## Catatan Pembayaran

Versi MVP ini menggunakan simulasi **QRIS DEMO** dengan payload non-EMVCo. Tombol simulasi hanya aktif bila `DEMO_PAYMENT_ENABLED=true` dan seluruh transaksi tercatat dengan status `paid_demo` serta badge `DEMO`.
