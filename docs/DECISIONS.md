# Aturan dan Keputusan PreSync

Aturan yang sudah disetujui pemilik proyek. Jangan mengubahnya tanpa bertanya, walaupun kodenya terlihat bisa disederhanakan. Alasan hanya ditulis jika memang diketahui.

## Akun

- Akun dibuat admin, satu per satu atau lewat impor Excel. Tidak ada pendaftaran mandiri.
- Akun baru mendapat link undangan (7 hari) dan pemiliknya membuat password sendiri. Admin tidak pernah mengetahui password anggota. Pengecualian: admin pertama dari `db:create-admin` mendapat password sementara.
- Lupa password memakai link lewat email (1 jam). Balasannya selalu sama, supaya orang tidak bisa menebak email yang terdaftar.
- Link hanya bisa dipakai sekali, dan link baru menghanguskan link lama.
- Mengganti password lewat link mengeluarkan semua perangkat lain, dan pemiliknya diberi tahu lewat email.
- Percobaan login dibatasi 10 kali per email dalam 15 menit, dan permintaan reset 3 kali. Batasnya per email, belum per alamat IP.
- Reset password publik dengan ID anggota dihapus, karena ID itu tercetak di kartu.
- Hanya admin dan pengelola kelas yang boleh memasang foto anggota.

## Absensi

- Peserta kelas adalah anggota dengan divisi dan angkatan yang sama dengan kelas. Kelas tanpa angkatan mewajibkan seluruh divisi.
- Scan lebih dari 15 menit setelah jam mulai dicatat terlambat. Terlambat tetap dihitung hadir, dan pengurus bisa mengoreksinya.
- Izin ditampilkan terpisah dan tidak menurunkan persentase. Rumusnya hadir / (hadir + alfa). Contoh: 10 pertemuan, 8 hadir, 1 izin, 1 alfa = 8 dari 9, atau 89%.
- Alfa baru dihitung setelah sesi ditutup.
- Pertemuan sebelum anggota bergabung tidak dihitung. Akun nonaktif juga tidak dihitung.
- Orang dari luar kelas tetap bisa scan, tetapi ditandai "tamu" dan tidak masuk persentase.
- Dashboard dan rekap memakai perhitungan yang sama (`src/lib/attendance.ts`). Rekap berbentuk tabel anggota x pertemuan.

### Scan

- Pengurus yang men-scan kartu anggota, bukan anggota sendiri.
- Scan langsung tercatat tanpa konfirmasi, supaya antrean cepat. Foto anggota tampil untuk mencegah titip absen.
- Jika orangnya berbeda, pengurus menekan "Bukan orangnya". Hanya scan miliknya sendiri dalam 10 menit terakhir yang bisa dibatalkan di sana.
- Anggota tanpa foto tetap tercatat dan bisa difoto di tempat.
- Tanpa internet, scan masuk antrean di browser dan dikirim otomatis. Scan susulan diterima walau sesi sudah ditutup, asalkan umurnya kurang dari 24 jam dan dilakukan pada tanggal sesi itu.

## Kas dan iuran

- Saldo berjalan dihitung berurutan, dan transaksi yang membuat saldo negatif ditolak.
- Iuran bersifat bulanan dengan nominal tetap. Tarif diisi per bulan di "Atur Tarif Iuran", dan bulan tanpa tarif tidak ditagih.
- Tagihan dimulai dari bulan akun dibuat dan berlaku untuk semua akun aktif, termasuk pengurus.
- Akun yang dinonaktifkan lalu diaktifkan lagi tetap ditagih untuk bulan selama nonaktif.
- Hanya kategori "Iuran Kas Rutin" atas nama anggota yang dihitung. Donasi tidak.
- Uang menutup bulan tertua dulu; sisanya masuk ke bulan berikutnya.
- "Catat Lunas" mencatat seluruh kekurangan, termasuk tunggakan. Pencatatan massal memakai satu nominal untuk semua yang dipilih.
- Bukti iuran lewat email hanya dikirim jika bendahara mencentangnya. Jika email gagal, pembayaran tetap tercatat.

## Privasi

| Data | Anggota | Pengelola kelas | Bendahara | Admin |
|---|---|---|---|---|
| Saldo, total bulanan, rincian pengeluaran | Ya | Ya | Ya | Ya |
| Pembayaran dan iuran sendiri | Ya | Ya | Ya | Ya |
| Nama pembayar, Log Transaksi, Buku Besar | Tidak | Tidak | Ya | Ya |
| Kehadiran sendiri | Ya | Ya | Ya | Ya |
| Kehadiran anggota lain | Tidak | Ya | Tidak | Ya |

- Akses ke nama pembayar ditentukan role lewat `canSeePayers`, apa pun pengaturan di halaman Hak Akses Menu.
- Keterangan pengeluaran terlihat oleh semua anggota, dan formulirnya memperingatkan hal itu.

## Teknis

- **Neon dan better-auth menggantikan Supabase** atas permintaan pemilik proyek. Jangan menambahkan Supabase lagi.
- **Hono dipakai untuk semua perubahan data.** Halaman tetap membaca database langsung di server.
- **Zustand hanya untuk state yang dipakai beberapa komponen.** Filter semester dan angkatan tetap di URL, supaya bisa dibagikan. Hak akses selalu diperiksa di server, tidak pernah dari store.
- **Foto disimpan di Postgres** sebagai JPEG kecil yang sudah diolah browser, di tabel terpisah (`member_photos`).
- Email dikirim dari `mail.miravatech.dev`. Paket gratis Resend dibatasi 100 email per hari.

## Batas yang diketahui

- ID kartu ISC berurutan, jadi bisa ditebak. Foto saat scan adalah pengamannya.
- `xlsx` 0.18.5 sudah lama dan punya kerentanan yang diketahui. Paket ini membaca file impor dari admin.

## Identitas visual (belum dirancang)

Yang sudah diputuskan: identitas baru memakai brand ISC yang ada. Logo ada di `design/isc-logo.svg` dan `design/isc-logo.png`. Warna utamanya biru, tetapi kode warna resmi belum dikonfirmasi.
