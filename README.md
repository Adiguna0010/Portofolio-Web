# Portofolio Web — Adiguna Nugroho Halomoan

Website portofolio interaktif untuk **Adiguna Nugroho Halomoan** (Elektronika Instrumentasi — Politeknik Teknologi Nuklir Indonesia, Yogyakarta).

## Fitur Utama
- **Bilingual (`ID` / `EN`)** — *toggle* bahasa instan pada navigasi atas.
- **Editorial & Precision Instrumentation UI** — antarmuka obsidian gelap dengan aksen *signal orange* (`#ff6b1a`), tipografi `Instrument Serif` + `IBM Plex Sans` + `IBM Plex Mono`, responsif di desktop, tablet, dan ponsel.
- **Filter & Pencarian Proyek** — filter berdasarkan kategori (*Otomasi Industri*, *IoT & Embedded*, *Instrumentasi*, *Web & Software*) serta pencarian kata kunci.
- **Galeri Detail Interaktif** — klik kartu proyek/kegiatan untuk membuka galeri multi-foto, keterangan teknis, dan tabel spesifikasi/pinout.
- **Mode Admin Lokal (IndexedDB)** — tambah, edit, hapus **Proyek** & **Kegiatan**, unggah banyak foto sekaligus (*drag & drop* + kompresi otomatis), pilih *cover photo*, beri *caption*, serta **Ekspor / Impor JSON** untuk backup.

## Cara Menjalankan Lokal
```bash
python3 -m http.server 8080
```
Lalu buka `http://localhost:8080` di browser.

## Mode Admin
- Klik tombol **Mode Admin** di pojok kanan atas.
- PIN demo lokal default: `0224` (dapat diubah di `js/app.js` pada konstanta `ADMIN_PIN`).
- Semua data dan foto tersimpan di **IndexedDB** browser. Gunakan tombol **Ekspor JSON** untuk mencadangkan data.
- Arsitektur penyimpanan terisolasi di `js/storage.js` sehingga mudah dihubungkan ke **Firebase Auth, Cloud Firestore, dan Cloud Storage**.

## Mengubah Email / Kontak
Buka `index.html` dan cari elemen `#contact-email-value` (dan `js/data.js` kunci `contactEmailPlaceholder`) untuk mengganti dengan alamat email aktif Anda.