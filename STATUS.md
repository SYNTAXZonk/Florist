# Status Implementasi

Selesai dibuat dan berjalan lokal:

- Frontend React (Vite) di `client/` — publik + admin, build produksi sukses
- Backend Express di `server/`
- Database default: **SQLite** (`server/dev.db`), driver async
- Opsi deploy: **MySQL/MariaDB** lewat `DB_DRIVER=mysql` + koneksi di `.env` (**sudah diuji runtime** di MariaDB 10.11 VPS — seed, login, API semua berfungsi)
- Seed awal (async, portable): admin + 4 kategori + 3 tema + 6 kota + 8 produk + 4 keunggulan + 3 ulasan
- API lokal sehat: `GET /api/health`
- Login admin sukses via cookie HttpOnly + Bearer fallback
- Upload gambar valid sukses, file palsu/HTML ditolak
- CRUD produk/kategori/tema/kota/keunggulan/ulasan/pengaturan sudah diuji lewat API test (68 assertion lulus)
- SEO teknis + pengaturan SEO & 8 warna tema dari admin selesai (diuji 62 assertion tambahan + verifikasi HTML/JSON-LD/sitemap/robots/manifest)
- Proxy Vite ke backend sudah aktif (termasuk `/sitemap.xml`, `/robots.txt`, `/site.webmanifest`)
- Alur pesan WhatsApp: form pesan cepat di halaman produk + template pesan dari admin (lihat bagian di bawah)
- Upload gambar otomatis dioptimasi server (resize maks 1920px + WebP via `sharp`) + pustaka gambar yang bisa dipakai ulang

## Optimasi upload gambar + pustaka gambar (selesai)

Permintaan terakhir: lanjutkan ke optimasi upload gambar (resize/WebP) + media library.

Yang diterapkan:

1. **Optimasi otomatis saat upload** (`server/src/routes/upload.js`, library `sharp`)
   - Validasi lama tetap: MIME + signature file JPG/PNG/GIF/WebP/AVIF, maks 5 MB. Ditambah batas 50 megapiksel (cegah dekompresi gambar raksasa).
   - Gambar valid diputar sesuai orientasi EXIF (`.rotate()`), di-resize maks 1920×1920 dengan `fit: inside` tanpa memperbesar gambar kecil, dikonversi ke **WebP kualitas 80** (GIF animasi tetap animasi), metadata/EXIF dibuang.
   - File disimpan sebagai `.webp` dengan nama acak dari server; respons API menyertakan `{ url, format, width, height, size, originalSize }` sehingga admin tahu hasil optimasinya. Gambar yang signature-nya lolos tapi rusak saat diproses → `400` (bukan `500`).
2. **Pustaka gambar (media library)** (`server/src/routes/media.js`, `client/src/components/MediaPicker.jsx`)
   - `GET /api/admin/media` — daftar semua gambar di `server/uploads/` (terbaru dulu) + ukuran, dimensi, format, `totalSize`; file non-gambar tidak ditampilkan. `DELETE /api/admin/media/:name` — hapus satu file; nama wajib polos berekstensi gambar (percobaan traversal `../` ditolak), wajib login admin.
   - Modal **Pustaka gambar** di admin: pencarian nama file, grid thumbnail dengan nama + dimensi × ukuran file, tombol hapus per gambar, upload baru langsung dari modal, mode tunggal (klik = pilih) dan mode banyak untuk produk (multi-pilih + tombol "Pakai yang dipilih").
   - Terintegrasi di: form **Produk** (tombol "Pilih dari pustaka", multi-pilih, duplikat otomatis dilewati), form **Kategori**, dan **Pengaturan situs** untuk logo, gambar hero, gambar tentang, dan gambar berbagi SEO (tombol "Pustaka" di tiap baris gambar).
3. **Hygiene**: file uji `.html` lama di `server/uploads/` dibersihkan.

Verifikasi:
- `npm run build` frontend: sukses (bundle memuat modal pustaka).
- `node /tmp/opencode/media-test.mjs`: **22 lulus, 0 gagal** — upload tanpa auth `401`; PNG 2800×1900 (3,2 MB) → WebP 1920px lebih kecil & tersaji `200 image/webp`; HTML berkedok PNG & byte sampah → `400`; gambar kecil tidak diperbesar; list media tanpa auth `401`, berisi metadata, tidak memuat file non-gambar; DELETE traversal (termasuk ter-encode) ditolak dan `.env` utuh; DELETE file hilang → `404`; hapus berhasil → file tak lagi tersaji & hilang dari daftar.
- Regresi: `api-test.mjs` **68 lulus**, `wa-test.mjs` **13 lulus** — tidak ada kerusakan.
- Server di-restart di `http://localhost:4000` dengan kode baru.
- Catatan: dependensi baru `sharp` (binary prebuilt per-platform; `npm install` di server akan menariknya). Verifikasi visual browser tetap belum tersedia (tidak ada Chromium di environment ini).

Langkah berikutnya sesuai roadmap: deploy staging + uji MySQL live, lalu lead/order log + tracking klik WA.

## Alur pesan WhatsApp (selesai)

Permintaan terakhir: order tetap via WhatsApp — buat alur pesan lebih rapi (form pesan cepat di halaman produk + template pesan WhatsApp dari admin).

Yang diterapkan:

1. **Form pesan cepat di halaman produk** (`client/src/components/WhatsAppOrderForm.jsx`)
   - Isian: jumlah (stepper 1–99), tanggal kirim (minimal hari ini), nama penerima, alamat/area kirim, ucapan di kartu, catatan tambahan.
   - Total estimasi dihitung otomatis dari harga efektif (diskon) × jumlah; validasi jumlah & tanggal dengan pesan error yang jelas.
   - Tombol **Kirim pesanan via WhatsApp** membuka `wa.me` dengan pesan terstruktur sesuai template admin; tombol **Tanya stok dulu** memakai template pertanyaan stok; tersedia pratinjau pesan sebelum dikirim.
   - Tombol WhatsApp di kartu produk (`ProductCard`) kini memakai template tanya stok (bukan teks tetap) dan menyertakan nama, kategori, harga, serta tautan produk.
2. **Template pesan WhatsApp dari admin** (`Pengaturan situs → 04. Template pesan WhatsApp`)
   - Field baru: `waOrderTemplate` (maks 2000 karakter) dan `waInquiryTemplate` (maks 1000 karakter), keduanya dimigrasikan otomatis ke DB lama (SQLite & MySQL), divalidasi server, dan ikut dikembalikan `GET /api/settings` (publik).
   - 12 placeholder: `{brand}`, `{product}`, `{category}`, `{price}`, `{quantity}`, `{subtotal}`, `{recipient}`, `{address}`, `{date}`, `{card}`, `{notes}`, `{url}`. Tombol placeholder menyisipkan ke kolom yang sedang aktif; ada penghitung karakter, pratinjau gelembung chat untuk kedua template, dan tombol "Pakai template bawaan".
   - Template kosong = memakai template bawaan di frontend (`DEFAULT_WA_ORDER_TEMPLATE`, `DEFAULT_WA_INQUIRY_TEMPLATE`). Baris yang semua placeholder-nya kosong (mis. field opsional tidak diisi) otomatis dihapus dari pesan; tanggal diformat Indonesia (`Rabu, 23 Desember 2026`).
3. **Util baru** (`client/src/utils.js`): `renderWaTemplate`, `waChatUrl`, `formatTanggalIndo`, `todayIso`, `WA_PLACEHOLDERS`, template bawaan. Template dirender sebagai teks biasa (React escape) dan di-`encodeURIComponent` pada tautan WA — aman dari XSS.

Verifikasi:
- `npm run build` frontend: sukses.
- `node /tmp/opencode/api-test.mjs`: **68 lulus, 0 gagal** (regresi tidak ada).
- `node /tmp/opencode/wa-test.mjs`: **13 lulus, 0 gagal** (field ada di admin & publik, batas panjang 2001/1001 → 400, tipe salah → 400, null → string kosong, simpan/restore template kustom, panjang maksimum tepat 2000/1000 diterima).
- Uji render template (Node, 12 cek): semua placeholder terisi, baris opsional kosong dihapus, tidak ada placeholder tersisa, format tanggal Indonesia, encoding URL WA benar.
- Server di-restart di `http://localhost:4000`; template di DB sudah dikembalikan ke nilai semula (kosong = bawaan).
- Catatan: verifikasi visual di browser headless belum dilakukan (tidak ada Chromium di environment ini).

Langkah berikutnya sesuai roadmap yang disepakati: optimasi upload gambar (resize/WebP) + deploy staging/MySQL live, lalu lead log + tracking klik WA.

## SEO & warna tema (selesai)

Permintaan terakhir: tingkatkan SEO hingga 100% dan admin bisa mengedit SEO serta warna dari panel admin.

Yang diterapkan:

1. **SEO global dari admin** (`Pengaturan situs → SEO & mesin pencari`)
   - `siteUrl` (canonical), `seoTitle`, `seoDescription`, `seoKeywords`, `seoOgImageUrl`, `seoTwitterHandle`, `seoGoogleVerification`, `seoBingVerification`, `seoIndex` (sakelar indeks).
   - Penghitung karakter judul/deskripsi, pratinjau hasil pencarian Google, unggah gambar Open Graph, chip tautan `sitemap.xml`/`robots.txt`/manifest.
   - Validasi server: URL `http(s)` tanpa query/hash/kredensial, handle Twitter regex, kode verifikasi regex, warna hex 6 digit; semua field baru dimigrasikan otomatis ke DB lama (SQLite `ALTER TABLE` + MySQL `ALTER TABLE`).
2. **SEO per konten**
   - Produk: `metaTitle`, `metaDescription` (form admin + API + schema).
   - Kategori: `description`, `metaTitle`, `metaDescription`; deskripsi kategori tampil di halaman katalog dan menjadi fallback meta.
3. **Injeksi HTML awal di server** (`server/src/seo.js`, `server/src/index.js`)
   - Express menyajikan `client/dist` dan menginjeksi `<title>`, description, keywords, robots, canonical, Open Graph, Twitter Card, verification, `theme-color`, JSON-LD, dan `<noscript>` per rute.
   - Rute dinamis: `/sitemap.xml`, `/robots.txt`, `/site.webmanifest`.
   - Status 404 untuk produk/kategori tidak ada atau nonaktif + `noindex`; admin selalu `noindex,nofollow` + header `X-Robots-Tag`; query pencarian `?q=` di katalog menjadi `noindex,follow`; canonical filter diarahkan ke `/katalog` atau `/kategori/:slug`.
   - Structured data: `Florist` (LocalBusiness), `WebSite` + `SearchAction`, `Product` + `Offer` (IDR, harga efektif diskon), `CollectionPage`/`ItemList`, `BreadcrumbList`, `AboutPage`, `ContactPage`.
   - Escaping aman: HTML/atribut, JSON-LD (`<` → `\u003c`), XML sitemap.
4. **SEO di sisi klien** (`client/src/components/Seo.jsx`, `client/src/seo.js`)
   - Meta, canonical, dan JSON-LD diperbarui saat navigasi SPA; JSON-LD memakai `#seo-jsonld` yang sama dengan hasil injeksi server.
   - Breadcrumb semantik `<nav aria-label="Breadcrumb">` + `aria-current`, skip-link, `alt` deskriptif, `decoding="async"`, `fetchpriority="high"` pada hero, `loading="lazy"` pada gambar non-hero, preconnect ke host gambar.
   - `client/index.html` diperbarui: favicon florist kustom, manifest, preconnect, fallback title/description; `client/public/favicon.svg` diganti dari template Vite.
5. **Warna tema dari admin** (`client/src/theme.js`, `AdminSettings.jsx`, CSS)
   - 8 warna: utama, utama gelap, aksen, latar, permukaan, teks utama, teks sekunder, tombol WhatsApp.
   - Color picker + input hex + reset per warna/semua; pratinjau tombol/kartu langsung; indikator kontras WCAG untuk teks utama, teks sekunder, dan tombol utama.
   - Diterapkan sebagai CSS variable di `:root` (publik + admin) lewat `applyTheme()`; warna turunan (`--green-pale`, `--terracotta-pale`, `--paper-warm`, `--line`, `--header-bg`, dll.) memakai `color-mix`; teks di atas tombol otomatis memilih putih/gelap berdasarkan kontras. Event `florist:theme` membuat perubahan langsung aktif setelah simpan.
   - Banyak warna hardcoded di CSS (header, footer, tombol WhatsApp, floating WA, topbar, CTA gradient, glow hero/login, fokus input, hover tabel admin) diganti memakai variable tema.

Verifikasi:
- API/SEO test tambahan: **62/62** cek lulus (validasi field SEO/warna, CSRF, noindex staging, canonical/siteUrl, OG/Twitter/verification, JSON-LD, sitemap, robots, manifest, meta produk/kategori, 404 + X-Robots-Tag, restore pengaturan).
- `node /tmp/opencode/api-test.mjs`: **68 lulus, 0 gagal**.
- Build produksi frontend sukses; HTML server diverifikasi: title/description/canonical/OG/Twitter/verification/JSON-LD, duplicate theme-color dihilangkan, `/robots.txt`, `/sitemap.xml`, `/site.webmanifest`, status 404 produk/rute tak dikenal, `X-Robots-Tag` admin/404.
- Restore pengaturan setelah test: `siteUrl` kosong, SEO title/description kembali, 8 warna kembali default, meta produk/kategori kembali kosong.

Catatan:
- Skor Lighthouse/PageSpeed 100 belum bisa diukur di environment ini karena tidak ada Chromium/Playwright. SEO teknis dan on-page sudah lengkap; setelah deploy isi `URL situs` dan jalankan Lighthouse untuk konfirmasi skor.
- Injeksi meta HTML awal & sitemap dinamis hanya aktif saat frontend diakses lewat Express (setelah `npm run build`); di Vite dev meta diperbarui oleh React dan rute SEO diproxy ke backend.
- MySQL/MariaDB **sudah diuji runtime** pada 23 Des 2026 (MariaDB 10.11 VPS): seed dari jarak jauh berhasil (11 tabel), aplikasi jalan penuh di atasnya (health, settings, login admin, API produk). Migrasi kolom sudah ditulis untuk kedua driver.

## Hardening keamanan putaran 2 (selesai)

Permintaan terakhir: perbaiki semuanya termasuk SQL injection, dan tambahkan animasi frontend + admin.

Perbaikan yang diterapkan:

1. **SQL injection**
   - Semua query runtime memakai placeholder berparameter; `order` di-quote backtick agar portabel SQLite + MySQL.
   - Pencarian memakai `LIKE ? ESCAPE '!'` + `escapeLike()` sehingga `%`, `_`, `!` dari pengguna diperlakukan literal.
   - Sort whitelist di aplikasi; nama tabel/kolom dari konstanta; klausa `WHERE` hanya konstanta internal.
   - Validasi ketat `server/src/validate.js` untuk ID, angka, array, URL, email, telepon, spesifikasi JSON.
   - Test injection pada `q`, `category`, `theme`, `city`, slug, login, ID admin, dan wildcard LIKE: semua aman.
2. **Autentikasi & sesi**
   - Token admin dipindah dari `localStorage` ke cookie `HttpOnly`, `SameSite=Lax`, `Path=/api`, `Secure` di production.
   - Proteksi CSRF: request cookie non-GET wajib `X-Requested-With: florist-admin` (403 tanpa header).
   - `POST /api/auth/logout`, `GET /api/auth/me` async + cek admin masih ada.
   - Login async, trim/lowercase email, batas panjang input, bcrypt dummy compare untuk email tak dikenal, rate limit tetap aktif.
   - `JWT_SECRET` & `ADMIN_PASSWORD` dirotasi ulang setelah hardening.
3. **Async & transaksi**
   - Semua route DB memakai `asyncHandler` + `await` (Express 4 tidak menangkap rejection async).
   - SQLite: antrean promise global + `AsyncLocalStorage` agar transaksi atomik dan tidak bercampur antar request.
   - MySQL: transaksi memakai satu koneksi per konteks via `AsyncLocalStorage`, `DB_NAME` divalidasi, parameter `undefined` dinormalisasi ke `NULL`.
   - Seed dikonversi ke async/await dan diuji pada DB baru (counts benar).
4. **Validasi error handling**
   - Input tidak valid → `400` dengan pesan jelas; ID tidak ditemukan → `404`; duplikat slug → `400`.
   - `null` pada field update tidak lagi memicu error constraint `500` (diperlakukan sebagai nilai default/keep).
   - Error JSON rusak → `400`, body terlalu besar → `413`, FK error → `400`; detail `5xx` disembunyikan di production.
5. **Header & upload**
   - `X-Powered-By` dimatikan, `cookie-parser`, CORS multi-origin (`CLIENT_URL` pisahkan koma), `TRUST_PROXY` opsional.
   - `/uploads/*` tetap dipaksa `Content-Type` gambar + `nosniff` + CSP sandbox; static dotfiles ditolak.
6. **Animasi frontend + admin**
   - Hook global `useReveal` (IntersectionObserver + MutationObserver) untuk `[data-reveal]` dengan stagger `--reveal-delay`; fallback reduced-motion.
   - Transisi halaman publik & admin (key router), hero Ken Burns + drift glow + stagger teks + scroll cue, sheen topbar, underline nav, dropdown animasi, tombol sheen/lift, hover kartu produk/kategori/ulasan/benefit, pulse ring WhatsApp, CTA gradient, hover footer.
   - Skeleton shimmer untuk katalog & detail produk, crossfade gambar galeri.
   - Admin: sidebar slide-in, stagger nav + active bar, avatar, entrance kartu/form, baris tabel stagger + aksen hover, status pill pulse, notice error/sukses, preview pop-in, stat count-up, login decor drift + stagger field + toggle password.
   - `prefers-reduced-motion` mematikan animasi dekoratif dan langsung menampilkan konten.

Verifikasi:
- `scripts/security-check.sh`: **21 cek [AMAN], 0 [RENTAN], 0 [LEWATI]**.
- API test (68 assertion): lulus semua — SQLi, wildcard, validasi settings/kategori/tema/kota/produk/ulasan/benefit, CRUD, error mapping.
- Seed pada DB SQLite baru: sukses (8 produk, 4 kategori, 3 ulasan, admin 1).
- `npm run build` frontend: sukses.
- Catatan: verifikasi visual di browser headless tidak tersedia di environment ini; build & API telah diverifikasi.

## Audit keamanan putaran 1 (selesai)

Audit otomatis: `scripts/security-check.sh` — hasil akhir **0 temuan rentan**.

Temuan yang diperbaiki:

1. JWT bisa dipalsukan dengan placeholder `JWT_SECRET` → secret dirotasi acak 256-bit; server production menolak start bila secret lemah/placeholder.
2. Password default `admin123` → password acak, hash bcrypt cost 12.
3. Upload `.html` berkedok gambar → stored XSS. Kini cek MIME + signature file, ekstensi ditentukan server, `nosniff` + CSP sandbox di `/uploads`.
4. Tidak ada security header → ditambahkan CSP, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`.
5. Login tanpa rate limit → maks 10 percobaan gagal / IP / 15 menit.
6. SQL khusus SQLite di kode bersama → diganti SQL portable; transaksi MySQL kini memakai satu koneksi (disempurnakan lagi di putaran 2).
7. URL `javascript:` bisa disimpan di pengaturan/produk → validasi server + `safeHref`/`safeImageSrc` di frontend.

Sisa risiko (rekomendasi lanjutan):

- Token admin masih di `localStorage` → **sudah diperbaiki di putaran 2 (cookie HttpOnly)**.
- Rate limiter in-memory (per-proses), cukup untuk single instance.
- File upload masih disk lokal.
- MySQL/MariaDB sudah diuji runtime pada 23 Des 2026 terhadap MariaDB 10.11 di VPS sungguhan.
- CSP masih mengizinkan `'unsafe-inline'` untuk script/style.

## Cara pakai cepat

Frontend:
```bash
cd client
npm run dev
```

Backend:
```bash
cd server
npm run dev
```

Admin:
- `http://localhost:5173/admin/login`
- Email & password: lihat `server/.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`)

## Yang bisa diatur admin
- Produk (nama, harga, diskon, foto, deskripsi, **metaTitle/metaDescription**, spesifikasi, tema, kota, unggulan, status)
- Kategori (**deskripsi, metaTitle/metaDescription**), tema, kota
- Keunggulan & ulasan
- Pengaturan situs (brand/logo/hero/gambar/teks/kontak/sosmed/footer)
- **SEO**: URL situs, judul/deskripsi/keywords beranda, gambar Open Graph, akun Twitter/X, verifikasi Google & Bing, sakelar indeks
- **Template pesan WhatsApp**: pesan pesanan (form pesan cepat) & tanya stok, 12 placeholder, pratinjau, tombol template bawaan
- **Warna tema**: 8 warna dengan color picker, reset, pratinjau, dan indikator kontras
- **Pustaka gambar**: pilih gambar yang sudah diupload (atau hapus) dari modal — produk multi-pilih, kategori & pengaturan mode tunggal; upload otomatis jadi WebP ter-resize

## Catatan MySQL
- Tidak bisa diuji di mesin ini karena tidak ada MySQL server lokal.
- Modul `mysql2` sudah terpasang dan kode driver MySQL sudah disiapkan (termasuk transaksi AsyncLocalStorage, backtick `order`, dan seed async).
- Untuk deploy: isi `.env` sesuai `README.md` (`DB_DRIVER=mysql`, `DB_*`), jalankan `node src/seed.js` dengan env yang sama, lalu start backend. Tabel & database dibuat otomatis saat start (butuh izin CREATE DATABASE; jika tidak ada, buat database manual).
- Kolom `order` memakai backtick sehingga kompatibel MySQL; SQLite memakai tanda kutip ganda di skema internalnya.
