# PreSync — Panduan Pengguna Informatics Study Club (ISC)

**PreSync** adalah aplikasi web resmi **Informatics Study Club (ISC)** untuk mengelola kehadiran anggota (presensi QR & Barcode), jadwal kelas, keuangan kas & iuran, serta administrasi keanggotaan dalam satu tempat.

🌐 **Akses Aplikasi**: [https://presentsync.vercel.app](https://presentsync.vercel.app)

🛠️ **Untuk pengembang**: lihat [Panduan Pengembang](docs/DEVELOPMENT.md).

---

## Daftar Isi
1. [Apa Itu PreSync?](#apa-itu-presync)
2. [Peran Pengguna & Hak Akses](#peran-pengguna--hak-akses)
3. [Mulai Cepat (Akun, Masuk, & Lupa Kata Sandi)](#mulai-cepat-akun-masuk--lupa-kata-sandi)
4. [Panduan Fitur Utama](#panduan-fitur-utama)
   - [Dashboard](#1-dashboard)
   - [Profil & Kartu Anggota (QR / Barcode)](#2-profil--kartu-anggota-qr--barcode)
   - [Kelas & Presensi](#3-kelas--presensi)
   - [Keuangan (Kas & Iuran)](#4-keuangan-kas--iuran)
   - [Panel Admin](#5-panel-admin)
5. [Tips Penggunaan di HP & Laptop](#tips-penggunaan-di-hp--laptop)
6. [Pertanyaan yang Sering Diajukan (FAQ)](#pertanyaan-yang-sering-diajukan-faq)
7. [Kontak Bantuan & Pengurus](#kontak-bantuan--pengurus)

---

## Apa Itu PreSync?

PreSync membantu kegiatan operasional **Informatics Study Club (ISC)** agar lebih rapi dan transparan:
- **Kartu Anggota Digital**: Setiap anggota otomatis mendapatkan ID unik ISC beserta QR Code dan Barcode 128 di halaman **Profil**.
- **Presensi Cepat**: Pengelola kelas cukup memindai QR/Barcode anggota menggunakan kamera HP atau laptop, tanpa mencatat manual di kertas.
- **Keuangan Transparan**: Pemasukan, pengeluaran, iuran per angkatan (*batch*), serta buku besar bulanan tercatat rapi.
- **Arsip Lintas Semester & Batch**: Kegiatan kelas, presensi, dan kas otomatis terkelompok berdasarkan **Semester Aktif** serta **Batch** (Reguler maupun ICC).

---

## Peran Pengguna & Hak Akses

Setiap akun memiliki satu atau lebih peran (*role*) sesuai tugasnya di ISC:

| Fitur / Menu | Anggota (`MEMBER`) | Pengelola Kelas (`CLASS_MANAGER`) | Bendahara (`TREASURER`) | Administrator (`ADMIN`) |
| :--- | :---: | :---: | :---: | :---: |
| **Dashboard & Profil (Kartu QR/Barcode)** | ✅ | ✅ | ✅ | ✅ |
| **Lihat Daftar Kelas & Riwayat Presensi** | ✅ | ✅ | ✅ | ✅ |
| **Buat Kelas, Buka Sesi, & Scan Presensi** | ❌ | ✅ | ❌ | ✅ |
| **Lihat Saldo, Pengeluaran, & Pembayaran Sendiri** | ✅ | ✅ | ✅ | ✅ |
| **Lihat Nama Pembayar, Log Transaksi, & Buku Besar** | ❌ | ❌ | ✅ | ✅ |
| **Lihat Kehadiran Anggota Lain** | ❌ | ✅ | ❌ | ✅ |
| **Catat Kas Masuk/Keluar & Iuran Batch** | ❌ | ❌ | ✅ | ✅ |
| **Panel Admin (Pengguna, Semester, Batch, Audit Log)** | ❌ | ❌ | ❌ | ✅ |

> **Catatan**: Jika Anda mencoba membuka menu yang bukan wewenang peran Anda, aplikasi akan menampilkan halaman **Akses Ditolak**. Hubungi Administrator jika Anda merasa seharusnya memiliki akses tersebut.

---

## Mulai Cepat (Akun, Masuk, & Lupa Kata Sandi)

### 1. Mendapatkan Akun
1. Akun dibuat oleh Administrator. Minta pengurus mendaftarkan Anda dengan **Nama Lengkap**, **Email**, dan **Divisi** (*Web Development*, *UI/UX*, atau *Machine Learning*).
2. Anda menerima **link undangan** lewat email atau langsung dari pengurus. Buka link itu dan buat kata sandi sendiri. Link berlaku 7 hari dan hanya bisa dipakai sekali.
3. Akun Anda otomatis mendapatkan **ID ISC** beserta kartu QR/Barcode.

### 2. Masuk ke Aplikasi
1. Buka halaman **Masuk** (`/login`).
2. Masukkan **Email** dan **Kata Sandi** Anda.
3. Centang **Ingat saya (30 hari)** jika Anda menggunakan perangkat pribadi agar tidak perlu sering login ulang.
4. Klik **Masuk** untuk menuju **Dashboard**.

### 3. Lupa Kata Sandi
- Klik **Lupa password?** di halaman masuk, lalu buka link yang dikirim ke email Anda (berlaku 1 jam).
- Jika tulisan itu berbunyi "Hubungi pengurus ISC", mintalah link reset melalui bagian [Kontak Bantuan](#kontak-bantuan--pengurus).

---

## Panduan Fitur Utama

### 1. Dashboard
Anggota melihat beranda pribadi: kartu QR/Barcode, status iuran, kehadiran semester ini, dan jadwal kelasnya. Pengurus melihat ringkasan organisasi, dan tombol **Beranda saya** membuka beranda pribadi mereka.

---

### 2. Profil & Kartu Anggota (QR / Barcode)
Buka menu **Profil** di bilah samping (*sidebar*) untuk melihat dan mengelola data pribadi Anda:
- **Status Keanggotaan**: Menampilkan status akun (`Aktif` / `Non-Aktif`), peran Anda, **Divisi**, **Batch**, dan **ID ISC**.
- **Kartu Presensi Digital**: Tunjukkan **QR Code** atau **Barcode 128** pada layar HP Anda kepada Pengelola Kelas saat sesi pertemuan berlangsung.
- **Ubah Data Diri & Kata Sandi**: Anda dapat memperbarui nama atau mengganti kata sandi akun langsung dari halaman ini.

---

### 3. Kelas & Presensi
Alur presensi di setiap pertemuan kelas berjalan seperti berikut:

```mermaid
flowchart LR
    A["Pengelola Kelas membuka sesi pertemuan"] --> B["Anggota membuka menu Profil & menunjukkan QR/Barcode"]
    B --> C["Pengelola Kelas scan di menu Scan Presensi"]
    C --> D["Kehadiran tercatat otomatis & muncul di Riwayat Presensi"]
```

- **Daftar Kelas (`/classes`)**: Lihat seluruh kelas sesuai divisi. Gunakan filter **Semester** dan **Batch** di bagian atas untuk melihat kelas pada periode aktif maupun arsip semester sebelumnya.
- **Scan Presensi (`/classes/scan`)** *(Khusus Pengelola Kelas & Admin)*:
  1. Pilih sesi pertemuan yang berstatus **Dibuka**.
  2. Arahkan kamera ke **QR Code / Barcode 128** anggota (atau masukkan kode ID ISC secara manual).
  3. Sistem otomatis mencegah pencatatan ganda jika kartu yang sama terpindai berulang kali dalam hitungan detik.
  4. Cocokkan foto yang tampil dengan orangnya. Jika berbeda, tekan **Bukan orangnya** (maksimal 10 menit setelah scan).
  5. Jika anggota belum punya foto, pastikan dia pemilik kartu, lalu tekan **Ambil Foto**. Hanya admin dan pengelola kelas yang bisa memasang foto.
  6. Buka halaman scan selagi ada internet. Jika internet putus, tetap scan seperti biasa; scan dikirim otomatis setelah online, paling lambat 24 jam. Jangan menutup tab atau menghapus data browser sebelum antreannya kosong.
- **Riwayat Presensi (`/classes/history`)**: Pantau daftar kehadiran di tiap sesi lengkap dengan status (`Hadir`, `Terlambat`, `Izin`) dan persentase kehadiran. Scan lebih dari 15 menit setelah jam mulai tercatat `Terlambat`, tetap dihitung hadir.
- **Rekap Excel**: Tombol **Unduh Rekap Excel** di halaman detail kelas menghasilkan tabel anggota x pertemuan. Persentase = hadir / (hadir + alfa); izin tidak mengurangi, dan sesi baru dihitung setelah ditutup.

---

### 4. Keuangan (Kas & Iuran)
Modul keuangan menjaga transparansi dana ISC:
- **Kas ISC (`/finance`)**: Semua anggota melihat saldo, total masuk dan keluar per bulan, rincian pengeluaran, dan pembayarannya sendiri. Nama pembayar dan rincian pemasukan hanya terlihat oleh bendahara dan admin.
- **Buku Besar (`/finance/ledger`)** *(Khusus Bendahara & Admin)*: Menampilkan rekap kas bulanan dan mutasi saldo berjalan.
- **Catat Transaksi (`/finance/transactions`)** *(Khusus Bendahara & Admin)*: Mencatat kas masuk atau kas keluar beserta keterangan dan tanggal transaksi.
- **Iuran (`/finance/dues`)** *(Khusus Bendahara & Admin)*: Mencatat iuran, satu per satu atau massal, dan memantau siapa yang belum lunas.
  1. Setiap awal semester, buka **Atur Tarif Iuran**, centang bulan yang ditagih, dan isi nominalnya. Bulan yang tidak dicentang tidak ditagih.
  2. Anggota ditagih mulai bulan akunnya dibuat. Hanya kategori **Iuran Kas Rutin** atas nama anggota yang dihitung; donasi tidak.
  3. Uang menutup bulan tertua dulu, jadi cicilan, tunggakan, dan bayar di muka terhitung otomatis.
  4. **Catat Lunas** mencatat seluruh kekurangan anggota, termasuk tunggakan. Pencatatan massal memakai satu nominal untuk semua yang dipilih.

---

### 5. Panel Admin
*(Khusus Administrator)*
Melalui menu **Konsol Admin (`/admin`)**, pengurus inti dapat mengelola keseluruhan sistem:
- **Pengguna & Role (`/admin/users`, `/admin/roles`)**: Menambah anggota baru, mengimpor data anggota massal via Excel (setiap anggota mendapat link undangan untuk membuat kata sandi), mengaktifkan/menonaktifkan akun, serta mengatur peran pengguna.
- **Divisi & Batch (`/admin/divisions`, `/admin/batches`)**: Mengelola daftar divisi dan angkatan (*Batch Reguler* berdurasi 1,5 semester maupun *Batch ICC / sub-batch* berdurasi 2 bulan).
- **Master Semester (`/admin/semesters`)**: Menentukan **Semester Aktif** yang sedang berjalan. Saat periode berganti, data lama otomatis terarsip rapi sehingga tetap bisa dilihat kapan saja lewat filter semester.
- **Hak Akses Menu (`/admin/permissions`)**: Mengatur menu apa saja yang boleh diakses tiap peran atau pengguna tertentu.
- **Audit Log (`/admin/audit-logs`)**: Mencatat seluruh riwayat perubahan data penting (siapa melakukan apa dan kapan) demi keamanan dan transparansi penuh.

---

## Tips Penggunaan di HP & Laptop
- **Untuk Anggota saat Absensi**: Naikkan kecerahan layar HP agar kamera Pengelola Kelas dapat membaca QR Code / Barcode dengan cepat.
- **Untuk Pengelola Kelas saat Scan**: Pastikan izin kamera pada browser (*Chrome* / *Safari*) sudah diizinkan untuk situs `presentsync.vercel.app`.
- **Navigasi di HP**: Tekan tombol menu (ikon garis tiga) di pojok kiri atas untuk membuka bilah samping (*sidebar*).

---

## Pertanyaan yang Sering Diajukan (FAQ)

**1. Mengapa kartu QR saya ditolak saat scan presensi?**
- Pastikan sesi pertemuan sudah **Dibuka** oleh Pengelola Kelas.
- Pastikan akun Anda berstatus **Aktif** (cek di halaman **Profil**).
- Jika muncul pesan sudah tercatat hadir atau duplikat, artinya absensi Anda pada sesi tersebut sudah berhasil masuk sebelumnya.

**2. Mengapa saya melihat halaman "Akses Ditolak" saat membuka tautan tertentu?**
- Halaman tersebut hanya tersedia untuk peran tertentu (misalnya Bendahara, Pengelola Kelas, atau Admin). Hubungi Administrator jika Anda memerlukan akses tambahan.

**3. Di mana saya bisa melihat data kelas atau kas semester lalu?**
- Buka halaman **Kelas** atau **Keuangan**, lalu pilih semester sebelumnya pada dropdown filter **Semester** di bagian atas halaman.

**4. Kamera tidak muncul saat membuka halaman Scan Presensi.**
- Periksa izin kamera di pengaturan browser Anda, pastikan tidak sedang dipakai aplikasi lain, lalu muat ulang (*refresh*) halaman.

---

## Kontak Bantuan & Pengurus

Jika mengalami kendala akun, lupa akses, atau menemukan masalah pada aplikasi, silakan hubungi pengurus melalui kontak berikut:
- **Email**: [farizsalman14@gmail.com](mailto:farizsalman14@gmail.com)
- **Discord**: `lumivax.`
- **Instagram**: [@slmvaax](https://instagram.com/slmvaax)
