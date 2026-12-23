# Toko Bunga — React + Admin

Situs katalog florist dengan panel admin. Frontend memakai React (Vite), backend Express + database.

## Fitur

### Publik
- Beranda: hero, kategori, produk pilihan, koleksi per kategori, keunggulan, ulasan, CTA WhatsApp
- Katalog: pencarian, filter kategori/tema/kota, urutkan harga/nama, skeleton loading
- Detail produk: galeri gambar (crossfade), spesifikasi, tag, **form pesan cepat WhatsApp** (jumlah, tanggal kirim, nama penerima, alamat/area kirim, ucapan kartu, catatan) dengan total estimasi, pratinjau pesan, tombol "Tanya stok dulu", dan tombol WhatsApp di kartu produk
- Halaman Tentang & Kontak (form kontak langsung ke WhatsApp)
- Tombol WhatsApp mengambang dengan pulse ring
- Animasi: scroll-reveal bertahap, transisi halaman, hover halus pada kartu/tombol/nav, Ken Burns hero, sheen topbar. Semua menghormati `prefers-reduced-motion`.
- **SEO lengkap**: judul & deskripsi unik per halaman, canonical, Open Graph/Twitter Card, JSON-LD (`Florist`/LocalBusiness, `WebSite` + SearchAction, `Product` + Offer IDR, `CollectionPage`/`ItemList`, `BreadcrumbList`, `AboutPage`, `ContactPage`), `sitemap.xml`, `robots.txt`, `site.webmanifest`, noindex untuk admin/404, fallback `<noscript>`, breadcrumb semantik, skip-link, alt gambar deskriptif, dan `fetchpriority` pada gambar hero.
- **Palet warna dari admin**: warna utama, utama gelap, aksen, latar, kartu, teks, teks sekunder, dan tombol WhatsApp diterapkan sebagai CSS variable; warna turunan dihitung otomatis dan kontras teks tombol dipilih otomatis.

### Admin (`/admin`)
- Login dengan sesi cookie `HttpOnly` (token tidak disimpan di `localStorage`)
- Dashboard statistik dengan angka count-up
- CRUD produk (gambar bisa diunggah, harga/diskon, spesifikasi, tema, kota, unggulan, **judul & deskripsi SEO per produk**)
- CRUD kategori (**deskripsi kategori + judul & deskripsi SEO per kategori**), tema, kota, keunggulan, ulasan
- Pengaturan situs: nama brand, logo, hero, gambar, teks, kontak, sosmed, footer
- **Pengaturan SEO**: URL situs/canonical, judul & deskripsi SEO beranda dengan penghitung karakter + pratinjau hasil Google, kata kunci, gambar Open Graph, akun Twitter/X, kode verifikasi Google Search Console & Bing, serta sakelar indeks (`noindex` untuk staging).
- **Pengaturan warna tema**: 8 color picker + input hex, tombol reset per warna/semua warna, pratinjau tombol & kartu langsung, indikator kontras WCAG (AA/AAA), diterapkan langsung ke publik dan admin.
- **Template pesan WhatsApp**: edit template pesan pesanan (form pesan cepat) dan template tanya stok/konsultasi dengan 12 placeholder (`{brand}`, `{product}`, `{category}`, `{price}`, `{quantity}`, `{subtotal}`, `{recipient}`, `{address}`, `{date}`, `{card}`, `{notes}`, `{url}`), tombol sisip placeholder ke kolom aktif, penghitung karakter, pratinjau gelembung chat, dan tombol "Pakai template bawaan". Baris yang semua placeholder opsionalnya kosong otomatis dihapus dari pesan.
- Animasi: sidebar/nav stagger, transisi halaman, entrance kartu & form, baris tabel, pill status pulse, count-up, error/sukses notice, preview gambar pop-in, dekorasi & stagger login
- **Pustaka gambar**: semua gambar yang pernah diunggah terkumpul di satu tempat (modal "Pustaka gambar" dengan pencarian, ukuran file & dimensi). Gambar bisa dipakai ulang di produk (multi-pilih), kategori, logo/hero/tentang/OG tanpa upload ulang, dan bisa dihapus dari pustaka. Upload otomatis dioptimasi server: diputar sesuai EXIF, di-resize maks 1920px, dikonversi ke WebP, metadata dibuang.

Semua konten publik diambil dari database melalui REST API — perubahan di admin langsung tampil.

## SEO teknis & cara kerjanya

- **HTML siap crawler**: saat frontend sudah di-build (`client/dist`), server Express menyajikan SPA sekaligus menginjeksi `<title>`, meta description/keywords/robots, canonical, Open Graph, Twitter Card, verification, `theme-color`, JSON-LD, dan fallback `<noscript>` sesuai rute (`/`, `/katalog`, `/kategori/:slug`, `/produk/:slug`, `/tentang`, `/kontak`, `/admin/*`) sebelum JavaScript berjalan. Crawler sosial media tetap mendapat meta lengkap.
- **Navigasi SPA**: komponen `Seo` (`client/src/components/Seo.jsx` + `client/src/seo.js`) memperbarui `<head>` dan JSON-LD saat berpindah halaman tanpa reload.
- **Rute SEO**: `/sitemap.xml` (beranda, katalog, kategori aktif, produk aktif, tentang, kontak, dengan `lastmod`), `/robots.txt` (memblokir `/admin` dan `/api/`, mencantumkan sitemap; saat "Status indeks" dimatikan menjadi `Disallow: /`), `/site.webmanifest` (nama, warna tema, ikon).
- **Status HTTP benar**: produk/kategori tidak ada atau nonaktif → `404` + `noindex`; rute tak dikenal → `404`; halaman admin → `noindex,nofollow` + header `X-Robots-Tag`.
- **URL kanonik**: isi `URL situs` di Pengaturan → SEO (mis. `https://www.tokobungamu.id`). Jika kosong, server memakai `SITE_URL` env lalu origin request. Untuk produksi selalu isi URL kanonik agar sitemap & canonical memakai domain final.
- **Konten unik**: isi `Judul SEO`/`Deskripsi SEO` beranda, `metaTitle`/`metaDescription` produk & kategori, serta deskripsi kategori. Jika dikosongkan, sistem memakai fallback cerdas dari nama brand, tagline, subjudul hero, atau deskripsi produk/kategori.
- **Catatan**: injeksi HTML awal & `/sitemap.xml` dinamis hanya aktif saat frontend diakses melalui server Express (setelah `npm run build`). Saat memakai Vite dev (`:5173`), meta tetap diperbarui di browser dan `/sitemap.xml`, `/robots.txt`, `/site.webmanifest` diproxy ke backend.

## Struktur

```text
client/   React + Vite (publik + admin)
server/   Express + DB layer (SQLite / MySQL) + upload
scripts/  security-check.sh (audit otomatis)
```

Butuh **Node.js 22.5+** (memakai `node:sqlite` bawaan untuk mode SQLite; dikembangkan di Node 22.23).

## Menjalankan lokal (SQLite)

Default sudah memakai SQLite, jadi tidak perlu install database.

```bash
cd server
npm install
cp .env.example .env   # lalu isi JWT_SECRET & ADMIN_PASSWORD
node src/seed.js       # buat admin + data contoh (jalankan sekali)
npm run dev            # http://localhost:4000
```

Terminal kedua:

```bash
cd client
npm install
npm run dev            # http://localhost:5173
```

Admin:
- URL (Vite dev): http://localhost:5173/admin/login
- URL (build disajikan backend): http://localhost:4000/admin/login
- Email: lihat `ADMIN_EMAIL` di `server/.env` (default `admin@bungaharum.id`)
- Password: lihat `ADMIN_PASSWORD` di `server/.env`

Untuk menguji build produksi + injeksi SEO server:
```bash
cd client && npm run build
# lalu buka http://localhost:4000/ (Vite dev di :5173 tetap bisa dipakai untuk pengembangan)
```

Password admin dibuat acak saat seed (atau memakai `ADMIN_PASSWORD` bila di-set) dan disimpan sebagai hash bcrypt di database. Tidak ada password default `admin123`. Untuk merotasi ulang, isi `ADMIN_PASSWORD` baru di `.env` lalu jalankan:

```bash
cd server
node -e "import('./src/env.js').then(async()=>{const b=(await import('bcryptjs')).default;const {run}=await import('./src/db.js');const email=(process.env.ADMIN_EMAIL||'admin@bungaharum.id').toLowerCase();const r=await run('UPDATE admins SET passwordHash=? WHERE LOWER(email)=?',b.hashSync(process.env.ADMIN_PASSWORD,12),email);console.log(r.changes?'password dirotasi':'email admin tidak ditemukan');process.exit(0)})"
```

## Deploy dengan MySQL

Backend memakai MySQL bila `DB_DRIVER=mysql` (default SQLite). Contoh `.env` production:

```env
DB_DRIVER=mysql
DB_HOST=host-mysql
DB_PORT=3306
DB_USER=user
DB_PASSWORD=password
DB_NAME=nama_database
JWT_SECRET=<string acak minimal 32 karakter, buat dengan: openssl rand -hex 32>
ADMIN_EMAIL=admin@domain-anda.id
ADMIN_PASSWORD=<password kuat>
CLIENT_URL=https://domain-frontend-anda
NODE_ENV=production
PORT=4000
# Opsional: fallback canonical/sitemap bila URL situs di admin dikosongkan
SITE_URL=https://www.domain-anda.id
# Opsional di belakang reverse proxy/HTTPS:
# TRUST_PROXY=1
# COOKIE_SECURE=true
```

Langkah:
1. Siapkan database MySQL (8+) dan user yang boleh membuat tabel. `initDb()` akan membuat database `DB_NAME` (bila belum ada; butuh izin `CREATE DATABASE`) dan seluruh tabel. `DB_NAME` hanya boleh huruf/angka/underscore. Kolom SEO & warna baru otomatis ditambahkan ke tabel lama lewat migrasi `ALTER TABLE` saat start.
2. Jalankan `node src/seed.js` **dengan env MySQL yang sama** untuk membuat admin + data contoh. Seed sekarang memakai `await` dan SQL portable untuk kedua driver.
3. Jalankan `npm start`, lalu build frontend (`cd client && npm run build`). Server Express langsung menyajikan `client/dist` di `PORT` yang sama **beserta injeksi meta SEO, sitemap, robots, dan manifest** — disarankan satu origin (atau reverse proxy yang meneruskan semua rute ke backend). Jika frontend di-host terpisah, arahkan `/api`, `/uploads`, `/sitemap.xml`, `/robots.txt`, `/site.webmanifest`, dan rute halaman ke backend agar injeksi SEO bekerja.
4. Set `CLIENT_URL` ke origin frontend (boleh lebih dari satu, pisahkan koma). Cookie sesi otomatis `Secure` di production kecuali `COOKIE_SECURE=false`.
5. Buka `/admin/login` → **Pengaturan situs**: isi `URL situs` (canonical), judul/deskripsi SEO, unggah gambar Open Graph, lalu simpan. Unduh `sitemap.xml`/periksa `robots.txt` dari chip di halaman pengaturan, dan daftarkan sitemap di Google Search Console/Bing Webmaster (kode verifikasi bisa diisi di panel admin).

Catatan:
- Di production (`NODE_ENV=production`), server menolak start bila `JWT_SECRET` kosong, terlalu pendek, atau masih placeholder.
- MySQL/MariaDB perlu InnoDB (default) karena relasi memakai foreign key. Kolom `order` di-quote dengan backtick sehingga aman di MySQL maupun SQLite.
- File upload disimpan lokal di folder `server/uploads/`. Untuk produksi, sebaiknya pindahkan ke object storage (S3/Cloudinary) atau mount volume persisten.
- **MySQL/MariaDB sudah diuji runtime** (23 Des 2026) pada MariaDB 10.11 di VPS production: seed (11 tabel + admin + data contoh), health check, settings publik, login admin, dan API produk — semua berfungsi. Kode driver juga menoleransi user yang tidak punya izin `CREATE DATABASE` (database dibuat manual lewat panel hosting, mis. cPanel).

## API ringkas

Publik:
- `GET /api/home`
- `GET /api/settings`
- `GET /api/categories`, `/api/themes`, `/api/cities`, `/api/benefits`, `/api/reviews`
- `GET /api/products?category=&theme=&city=&q=&min=&max=&sort=&limit=&featured=`
- `GET /api/products/:slug`
- `GET /sitemap.xml`, `GET /robots.txt`, `GET /site.webmanifest` (dinamis dari pengaturan admin)
- Rute halaman (`/`, `/katalog`, `/kategori/:slug`, `/produk/:slug`, `/tentang`, `/kontak`) menyajikan HTML dengan meta SEO terinjeksi saat `client/dist` tersedia

Auth & admin:
- `POST /api/auth/login` → set cookie `admin_session` (HttpOnly) dan mengembalikan `{ token, admin }` untuk klien API/CLI
- `POST /api/auth/logout` → hapus cookie sesi
- `GET /api/auth/me` → data admin dari sesi aktif
- `GET /api/admin/stats`
- `GET|POST|PUT|DELETE /api/admin/products`, `/api/admin/categories`, `/themes`, `/cities`, `/benefits`, `/reviews`
- `GET|PUT /api/admin/settings` — termasuk field SEO (`siteUrl`, `seoTitle`, `seoDescription`, `seoKeywords`, `seoOgImageUrl`, `seoTwitterHandle`, `seoGoogleVerification`, `seoBingVerification`, `seoIndex`), template WhatsApp (`waOrderTemplate` maks 2000 karakter, `waInquiryTemplate` maks 1000 karakter), dan 8 warna tema (`themePrimary`, `themePrimaryDark`, `themeAccent`, `themeBackground`, `themeSurface`, `themeInk`, `themeMuted`, `themeWhatsApp`)
- Produk menerima `metaTitle` & `metaDescription`; kategori menerima `description`, `metaTitle`, `metaDescription`
- `POST /api/upload` (multipart, field `image`) — gambar dioptimasi server menjadi WebP (maks 1920px, kualitas 80, EXIF dibuang); respons `{ url, format, width, height, size, originalSize }`
- `GET /api/admin/media` → daftar pustaka gambar `{ items: [{ name, url, size, width, height, format, updatedAt }], totalSize, count }`; `DELETE /api/admin/media/:name` menghapus satu file (nama file wajib polos & berekstensi gambar)

Cara autentikasi:
- Browser (panel admin): cookie `admin_session` dikirim otomatis (`credentials: 'include'`). Untuk request yang mengubah data (non-GET), wajib header `X-Requested-With: florist-admin` (proteksi CSRF; tanpa itu server membalas `403`).
- API/CLI: header `Authorization: Bearer <token>` dari respons login (tidak wajib header CSRF).

## Keamanan

- **Sesi cookie `HttpOnly` + `SameSite=Lax` + `Path=/api`** (otomatis `Secure` di production, bisa diatur lewat `COOKIE_SECURE` / `COOKIE_SAME_SITE`). Token tidak lagi disimpan di `localStorage`; frontend memeriksa sesi lewat `/api/auth/me`.
- **CSRF**: request cookie non-GET wajib header kustom `X-Requested-With: florist-admin`.
- `JWT_SECRET` wajib acak >= 32 karakter; production gagal start bila placeholder. Token berlaku 1 hari. Login dibatasi 10 percobaan gagal per IP per 15 menit (`429` + `Retry-After`), dengan perbandingan bcrypt dummy untuk email tak dikenal agar timing setara.
- **SQL injection**: seluruh nilai memakai query berparameter (`?`). `ORDER BY` dari input pengguna memakai whitelist di aplikasi. Pencarian `LIKE` meng-escape `%`, `_`, `!` (`ESCAPE '!'`). Nama tabel/kolom berasal dari konstanta, bukan input. ID/angka/array/URL/JSON divalidasi ketat (`server/src/validate.js`) sehingga input aneh menghasilkan `400`, bukan `500`.
- **Validasi**: panjang teks, rentang angka, diskon < harga, ID relasi harus ada, URL hanya `http(s)`, tautan internal `/...`, `/uploads/...`, atau gambar; `javascript:`/`data:` ditolak di server dan frontend (`safeHref`/`safeImageSrc`). Warna tema wajib hex 6 digit (`#RRGGBB`), `siteUrl` hanya `http(s)` tanpa kredensial/query/hash, dan kode verifikasi/akun Twitter divalidasi regex.
- **Injeksi SEO aman**: semua nilai dari database di-escape untuk HTML/atribut (`esc()`), JSON-LD di-escape (`<` → `\u003c`) agar tidak bisa menutup tag `<script>`, dan sitemap meng-escape URL XML. Path yang dipakai untuk query selalu parameterized.
- **Upload gambar**: hanya JPG/PNG/GIF/WEBP/AVIF valid (cek MIME + signature file), ukuran input maks 5 MB dan maks 50 megapiksel (cegah dekompresi berlebih). File yang lolos kemudian diproses server dengan `sharp` — diterapkan orientasi EXIF, di-resize maks 1920×1920 (tidak diperbesar), dikonversi ke WebP kualitas 80 (animasi GIF dipertahankan), dan metadata dibuang — lalu disimpan dengan nama acak berekstensi `.webp` dari server. Gambar rusak yang lolos cek signature ditolak `400` saat pemrosesan. `/uploads/*` disajikan dengan `Content-Type` gambar tetap + `X-Content-Type-Options: nosniff` + `Content-Security-Policy: default-src 'none'; sandbox`. Pustaka gambar (`GET/DELETE /api/admin/media`) wajib login admin; hapus file menolak nama berisi path/traversal.
- **Header**: `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`; `X-Powered-By` dimatikan.
- **Async & transaksi**: driver SQLite dan MySQL sama-sama async; SQLite diserialisasi lewat antrean promise, dan transaksi memakai `AsyncLocalStorage` agar tetap atomik tanpa bercampur dengan request lain. Error duplikat/FK dipetakan ke `400`.
- Uji otomatis: `scripts/security-check.sh` (jalankan saat server hidup; membaca kredensial dari `server/.env` via Node).

Sisa risiko yang perlu diketahui:
- Rate limit disimpan di memori proses; untuk multi-instance gunakan store bersama (Redis).
- File upload masih di disk lokal; gunakan object storage di production.
- Jalankan di belakang HTTPS/reverse proxy di production (cookie `Secure` butuh HTTPS).
- MySQL/MariaDB sudah diverifikasi terhadap server sungguhan (MariaDB 10.11); tetap lakukan smoke test CRUD/upload setelah deploy production.
- CSP frontend saat ini masih mengizinkan `'unsafe-inline'` untuk script/style (bawaan setup Vite/CSS inline); perketat bila memungkinkan di masa depan.
- Skor Lighthouse 100 belum diukur di browser pada environment ini (tidak ada Chromium); verifikasi dilakukan lewat HTML server, API, dan build. Setelah deploy, jalankan Lighthouse/PageSpeed Insights dan isi `URL situs` agar canonical/sitemap memakai domain final.

## Catatan desain & animasi

Tidak memakai template UI generik. Palet bawaan kertas hangat + hijau daun + aksen terracotta, tipografi serif untuk judul dan sans untuk teks, fokus pada foto produk dan alur pemesanan WhatsApp. Seluruh palet kini bisa diubah admin lewat color picker (lihat `client/src/theme.js`; warna turunan memakai `color-mix` dan teks tombol otomatis memilih putih/gelap berdasarkan kontras).

Sistem animasi ada di bagian bawah `client/src/index.css`:
- `client/src/hooks/useReveal.js` — IntersectionObserver + MutationObserver global untuk `[data-reveal]`; elemen baru (hasil fetch/pindah halaman) otomatis teramati; fallback langsung tampil bila `prefers-reduced-motion: reduce`.
- `client/src/components/AnimatedNumber.jsx` — count-up angka statistik dashboard.
- Transisi halaman memakai key router di `PublicLayout` dan `AdminLayout`.
- Semua animasi dekoratif (Ken Burns, drift, sheen, pulse, shimmer, count-up) dinonaktifkan/dipercepat di bawah `prefers-reduced-motion`.
