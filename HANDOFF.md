# Handoff PreSync

> Diperbarui: 29 Desember 2026  
> Untuk: agent AI atau pengembang yang melanjutkan proyek ini

Baca [AGENTS.md](AGENTS.md) untuk aturan kerja, [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) untuk cara menjalankan proyek, dan [docs/DECISIONS.md](docs/DECISIONS.md) untuk aturan yang sudah disetujui.

## Tujuan

PreSync siap dipakai anggota Informatics Study Club (ISC): akun aman, absensi dan kas bisa dipercaya, scan tetap jalan saat internet lemah, data iuran terjaga, dan tampilannya memakai identitas ISC.

## Status

Empat dari lima tahap sudah tayang di https://presentsync.vercel.app. Kode aplikasi terakhir ada di commit `7fae726`.

| Tahap | Status |
|---|---|
| 1. Akun dan kas | Selesai |
| 2. Absensi dan rekap | Selesai |
| 3. Hari kelas: foto saat scan, pembatalan, antrean offline | Selesai |
| 4. Beranda anggota, iuran bulanan, privasi | Selesai |
| 5. Identitas visual baru | **Belum dirancang** |

Perpindahan ke Neon, better-auth, Hono, Resend, dan Zustand juga selesai.

**Pemeriksaan 29 Desember 2026:** 28 tes dan type-check lolos, dan langkah membuat database di `docs/DEVELOPMENT.md` sudah dicoba dari awal. Lint melaporkan 2 error lama.

**Data produksi, terakhir dicek 27 Desember 2026:** 1 pengguna, 0 transaksi kas, dan satu semester aktif "Ganjil 2026/2027". Tarif iuran belum diisi, jadi belum ada anggota yang ditagih.

**Belum diuji:**
- Halaman setelah login di situs live.
- Sesi kelas sungguhan dengan HP dan kartu asli.
- Form tarif iuran dengan beberapa semester.
- Pencatatan iuran massal dengan nominal baru di browser.
- Pengaturan akses menu khusus per pengguna.

## Tugas berikutnya: identitas visual baru

Rancang dulu, tunjukkan ke pemilik proyek, dan tunggu persetujuan sebelum menulis kode.

1. Lihat `design/isc-logo.png`, lalu tanyakan warna resmi ISC. Logo didominasi biru: cincin luar `#055DC4`, gradasi huruf S dari `#00BDFF` ke biru tua, dan garis sirkuit `#1459AC`, di atas abu-abu `#C0C0C0`. Kuning, oranye, dan merah hanya berasal dari lambang Universitas Pamulang di dalam logo, jadi bukan warna ISC. Logo ini digambar ulang, sehingga kode warnanya belum tentu persis dengan aslinya.
2. Tunjukkan rancangan: palet terang dan gelap, huruf, letak logo, halaman login, dan kartu anggota.
3. Setelah disetujui, kerjakan di `main`, lalu periksa di HP dan desktop, mode terang dan gelap.

Yang perlu diketahui:
- Palet sekarang ungu, diatur di `src/app/globals.css`. Huruf diatur di `src/app/layout.tsx`.
- Mengganti `globals.css` saja tidak cukup. Warna juga ditulis langsung di 23 file, terbanyak di `finance-dashboard-client.tsx`, `dues-workspace-client.tsx`, dan `member-code-export.ts`. Periksa satu per satu: sebagian warna punya arti (hijau untuk masuk, merah untuk keluar), dan email serta ekspor kartu memang tidak bisa memakai token CSS.
- Biru muda `#00BDFF` terlalu terang untuk teks di latar putih. Hitung kontras setiap pasangan warna.
- Logo penuh terlalu rinci untuk ukuran kecil. Rancang juga versi sederhananya untuk topbar dan favicon.
- QR dan barcode harus tetap bisa di-scan. Jangan mengurangi kontras atau ruang kosong di sekelilingnya.
- Logo belum dipakai di aplikasi.

## Pekerjaan terpisah

Jangan dicampur dengan tahap 5. Tanyakan dulu sebelum mengerjakannya.
- Ganti atau perbarui `xlsx` 0.18.5, yang punya kerentanan yang diketahui.
- Perbaiki 2 error lint lama: `finance-dashboard-client.tsx` dan `theme-toggle.tsx`.

## Menunggu pemilik proyek

- Mengisi tarif lewat **Keuangan > Input Uang Kas > Atur Tarif Iuran**.
- Mencoba satu sesi kelas sungguhan.
- Mengundang 2-3 orang sebelum mengimpor semua anggota, karena Resend dibatasi 100 email per hari.
- Menonaktifkan project Supabase lama beserta kuncinya.

## Catatan

- `scripts/` di komputer pemilik proyek berisi alat Discord dan Google Form. Folder itu bukan bagian aplikasi dan sengaja tidak di-commit.
