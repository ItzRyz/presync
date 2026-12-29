# Panduan Pengembang PreSync

Untuk pengembang dan agent AI yang mengerjakan kode PreSync. Panduan pengguna ada di [README.md](../README.md), aturan bisnis dan alasannya di [DECISIONS.md](DECISIONS.md), dan status pekerjaan terakhir di [HANDOFF.md](../HANDOFF.md).

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Aplikasi | Next.js 16.4.5 (App Router), React 19, TypeScript, Tailwind 4, Base UI |
| Database | Neon Postgres, Drizzle ORM, node-postgres |
| Login | better-auth (email dan password) |
| API | Hono 5 di `/api` |
| Email | Resend |
| State di browser | Zustand |
| Validasi | Zod 4 |
| Cache | Upstash Redis, opsional |
| Runtime dan paket | Bun |
| Hosting | Vercel, region `sin1` |

Next.js di proyek ini punya perubahan yang mungkin belum Anda kenal. Baca panduan terkait di `node_modules/next/dist/docs/` sebelum menulis kode Next.js.

## Menjalankan di komputer lokal

Perlu Bun dan Postgres lokal. Jangan memakai database produksi untuk pengembangan.

1. Pasang paket: `bun install`.
2. Buat database kosong, misalnya `presync`.
3. Salin `.env.example` menjadi `.env.local`, lalu isi `DATABASE_URL`, `BETTER_AUTH_SECRET` (minimal 32 karakter), dan `NEXT_PUBLIC_APP_URL`.
4. Buat tabel:

   ```bash
   bunx drizzle-kit export > schema.sql
   psql "<DATABASE_URL>" -v ON_ERROR_STOP=1 -f schema.sql
   ```

   Hapus `schema.sql` setelah selesai. Jangan memakai `bun run db:push` di Postgres 19 lokal, karena gagal tanpa pesan error.
5. Isi data awal (divisi, role, menu, semester, batch): `bun run db:seed`.
6. Buat admin pertama: `bun run db:create-admin email@contoh.com Nama Lengkap`. Password sementaranya dicetak di terminal.
7. Jalankan: `bun run dev`.

### Env

Diperiksa saat aplikasi berjalan oleh `src/env.ts`.

| Nama | Wajib | Keterangan |
|---|---|---|
| `DATABASE_URL` | Ya | Di Neon, pakai alamat pooled (`-pooler`). Di produksi, tanpa parameter TLS seperti `sslmode` |
| `BETTER_AUTH_SECRET` | Ya | Minimal 32 karakter |
| `NEXT_PUBLIC_APP_URL` | Ya | Alamat aplikasi tanpa path. Harus sama persis dengan alamat yang dibuka, termasuk port |
| `RESEND_API_KEY`, `EMAIL_FROM` | Tidak | Email aktif hanya jika keduanya diisi. Tanpa itu, admin menyalin link secara manual |
| `DIRECT_URL` | Tidak | Koneksi langsung untuk `drizzle-kit` |
| `DATABASE_SSL_CA` | Tidak | Sertifikat CA jika server memakai sertifikat sendiri. Neon tidak membutuhkannya |
| `DATABASE_POOL_MAX` | Tidak | 1 sampai 50, default 3 |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | Tidak | Tanpa keduanya, data dibaca langsung dari database |
| `CRON_SECRET` | Tidak | Diperiksa formatnya, tetapi belum dipakai kode mana pun |

## Struktur kode

| Lokasi | Isi |
|---|---|
| `src/app/(auth)/` | Halaman login, lupa password, dan buat password |
| `src/app/(dashboard)/` | Halaman setelah login |
| `src/app/api/[[...route]]/` | Meneruskan semua `/api` ke Hono |
| `src/server/api/` | Rute Hono: hak akses dan validasi |
| `src/server/services/` | Logika perubahan data dan audit log |
| `src/lib/db/schema.ts` | Semua tabel |
| `src/lib/db/queries/` | Data yang dibaca halaman |
| `src/lib/validation/` | Skema Zod |
| `src/lib/attendance.ts`, `src/lib/dues.ts` | Perhitungan absensi dan iuran, tanpa akses database |
| `src/lib/rbac.ts` | Pengguna yang login, role, dan akses menu |
| `src/stores/` | State Zustand yang dipakai beberapa komponen |
| `src/proxy.ts` | Mengarahkan halaman ke login dan memperpanjang sesi |

### Alur data

- **Membaca:** halaman (server component) memanggil `src/lib/db/queries/` secara langsung.
- **Mengubah:** komponen memanggil `api` lewat `useMutate()` dari `src/lib/api-client.ts`, lalu rute Hono, service, dan database. Jika berhasil, `useMutate()` memuat ulang data halaman.
- Balasan API selalu `{ success, message }`, ditambah data jika perlu.

### Menambah rute API

1. Buat skema input di `src/lib/validation/`.
2. Tulis logika di `src/server/services/`, dan panggil `recordAuditLog` untuk perubahan data penting.
3. Daftarkan rute di `src/server/api/` dengan `allow(...role)` dan `validate(...)`.
4. Untuk pesan kesalahan yang boleh dibaca pengguna, lempar `UserError`. Error lain dicatat di server dan dibalas dengan pesan umum.

Semua rute otomatis wajib login, kecuali yang tercantum di `PUBLIC_PATHS` (`src/server/api/context.ts`). Permintaan yang mengubah data dari situs lain ditolak. `app.test.ts` memeriksa kedua hal ini untuk semua rute, dan memeriksa bahwa anggota biasa ditolak di rute pengelola. Rute yang memang untuk semua anggota didaftarkan di `MEMBER_PATHS` dalam tes itu.

### Hal yang mudah salah

- **Kas:** catat transaksi hanya lewat `appendCashEntries`. Fungsi ini mengunci buku kas dan menjaga urutan serta saldo. Urutkan transaksi dengan `seq`, bukan tanggal.
- **Waktu:** gunakan `src/lib/wib.ts` untuk tanggal. Server berjalan dalam UTC, sedangkan aturan aplikasi memakai WIB.
- **Privasi:** jangan mengirim data anggota lain ke halaman lalu menyembunyikannya di tampilan. Batasi di query, karena isi halaman bisa dibaca dari browser.
- **Endpoint better-auth** sengaja tidak dipasang. Semua akses lewat Hono, supaya batas percobaan login berlaku.
- **Cache:** setelah mengubah data yang di-cache, hapus kuncinya (`src/lib/cache/`).

## Tes dan pemeriksaan

```bash
bunx tsc --noEmit
bun run lint
bun test
bun run build
```

- Tanpa `TEST_DATABASE_URL`, `bun test` melewati tes yang memakai database. Hasil itu belum cukup untuk merilis.
- Isi `TEST_DATABASE_URL` dengan database lokal sementara yang sudah punya tabel dan data awal. Tes menulis data, jadi **jangan pernah mengisinya dengan database produksi**.
- Hasil lengkap pada 29 Desember 2026: 28 tes lolos.
- Lint masih melaporkan 2 error lama (`finance-dashboard-client.tsx`, `theme-toggle.tsx`) dan 6 peringatan. Jangan menambah yang baru.
- Email dalam tes ditangkap server palsu, jadi tidak ada yang terkirim.

Untuk perubahan hak akses, login sebagai setiap role dan periksa isi mentah halamannya. Pastikan login berhasil dulu; halaman login yang kosong dari nama anggota bukan bukti bahwa data aman.

## Mengubah database

Proyek ini tidak menyimpan file migrasi. `src/lib/db/schema.ts` adalah acuannya.

1. Ubah `schema.ts`.
2. Uji di database lokal yang baru.
3. Tulis SQL untuk produksi dan minta persetujuan pemilik proyek.
4. Jalankan SQL itu di Neon **sebelum** push, supaya kode baru tidak mencari tabel atau kolom yang belum ada. Untuk menghapus tabel atau kolom, lakukan setelah kode baru tayang.

`db:seed` hanya menambah menu yang belum ada. Perubahan hak akses menu yang sudah ada harus diterapkan ke database produksi secara terpisah.

## Rilis

- Push ke `main` di `github.com/ItzRyz/presync` langsung tayang di https://presentsync.vercel.app.
- Project Vercel: `itzryzs-projects/presync`. Project Neon: `twilight-credit-70516363`.
- Setelah push: pastikan deployment berhasil, halaman login terbuka, dan log Vercel bebas error.
- Tab yang masih memakai versi lama perlu dimuat ulang.

## Masalah yang pernah muncul

| Gejala | Penyebab dan solusi |
|---|---|
| `bun run start` membalas 500 | Env belum lengkap. Lihat tabel env |
| Login lokal membalas 403 | Alamat atau port tidak sama dengan `NEXT_PUBLIC_APP_URL` |
| `bun run start` gagal terhubung ke Postgres lokal | Mode produksi mewajibkan TLS. Pasang sertifikat di Postgres lokal dan isi `DATABASE_SSL_CA`, atau pakai `bun run dev` |
| `db:push` selesai, tetapi tabel tidak ada | Terjadi di Postgres 19 lokal. Pakai `drizzle-kit export` |
