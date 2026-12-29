<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## PreSync

Aplikasi absensi dan kas Informatics Study Club (ISC). Baca sebelum mulai:

- [HANDOFF.md](HANDOFF.md): status terakhir dan langkah berikutnya.
- [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md): menjalankan proyek, struktur kode, tes, database, dan rilis.
- [docs/DECISIONS.md](docs/DECISIONS.md): aturan bisnis dan privasi yang sudah disetujui.

### Aturan kerja

- Jawab dalam bahasa Indonesia, singkat dan jelas. Teks aplikasi dan dokumentasi juga berbahasa Indonesia; istilah kode tetap apa adanya.
- Fitur baru dan perubahan tampilan dirancang dulu. Tulis kode setelah pemilik proyek menyetujui rancangannya.
- Pekerjaan yang sudah disetujui boleh di-commit dan di-push langsung ke `main`, tanpa branch atau PR. **Push ke `main` langsung tayang.** Izin ini berlaku sampai aplikasi mulai dipakai anggota; tanyakan lagi setelah itu.
- Tanya dulu sebelum mengubah database produksi, mengubah env Vercel, atau mengirim email ke orang sungguhan.
- Sebelum push, jalankan `bunx tsc --noEmit`, `bun run lint`, `bun run build`, dan `bun test` dengan `TEST_DATABASE_URL` yang mengarah ke database lokal sementara.
- Buat perubahan sekecil mungkin yang tetap lengkap, dan pakai helper yang sudah ada.
- Perbarui `README.md` jika cara pakai atau hak akses berubah, `docs/DECISIONS.md` jika aturan berubah, dan `HANDOFF.md` setelah pekerjaan selesai.
- Jangan menulis rahasia (password, token, `DATABASE_URL`) di repo atau di chat.
