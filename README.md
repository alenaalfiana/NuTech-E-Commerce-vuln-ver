# NuTech Digital — Aplikasi E-Commerce Rentan untuk Latihan DevSecOps

> **PERINGATAN KEAMANAN:** Aplikasi ini **SENGAJA dibuat rentan** sebagai media pembelajaran dan simulasi DevSecOps (SAST, DAST, SCA, pentesting lokal, dan hardening). Aplikasi ini **hanya boleh dijalankan di lingkungan lokal atau staging** menggunakan **data dummy**, serta dikonfigurasi agar seluruh port hanya bind ke `127.0.0.1`. Jangan pernah men-deploy aplikasi ini ke jaringan publik atau memakai kredensial/data asli.

---

## Ringkasan Proyek

**NuTech Digital** adalah aplikasi toko online sederhana berbasis **Node.js (Express + EJS)** dan **PostgreSQL** yang mencakup fitur e-commerce dasar sekaligus 12 kerentanan keamanan yang disengaja.

### Fitur Aplikasi
- **Autentikasi:** Registrasi (`/register`), login (`/login`), dan logout (`/logout`).
- **Katalog & Pencarian Produk:** Daftar produk (`/` dan `/products`) serta pencarian berdasarkan nama, kategori, atau deskripsi (`GET /products?q=...`).
- **Detail Produk & Review:** Informasi stok/harga (`/products/:id`) serta pengiriman ulasan pelanggan (`POST /products/:id/reviews`).
- **Keranjang & Checkout:** Tambah, ubah jumlah, hapus item keranjang (`/cart`, `/cart/add`, `/cart/update`, `/cart/remove`), dan proses checkout (`/checkout`).
- **Riwayat Pesanan:** Daftar pesanan pengguna (`/orders`) dan detail pesanan (`/orders/:id`).
- **Panel Admin:** Manajemen produk (tambah/hapus) dan pembaruan status pesanan (`/admin`).
- **Observabilitas & Healthcheck:** Endpoint `/health` (status aplikasi & koneksi PostgreSQL) dan `/metrics` (metrik Prometheus via `prom-client`).

---

## Struktur Direktori (Tahap 1)

```text
.
├── .env.example                 # Template variabel environment (tanpa secret asli)
├── package.json                 # Dependensi proyek (termasuk lodash@4.17.15) & skrip npm
├── db/
│   ├── init.sql                 # Skema tabel PostgreSQL & data dummy produk
│   └── seed.js                  # Skrip inisialisasi skema, produk, review, & user dummy
├── docs/
│   └── VULNERABILITIES.md       # Panduan teknis detail seluruh kerentanan
├── public/
│   ├── css/style.css            # Stylesheet antarmuka
│   └── images/placeholder.svg   # Gambar placeholder produk
├── src/
│   ├── app.js                   # Konfigurasi Express, session, dan routing
│   ├── server.js                # Entry point HTTP server (bind default 127.0.0.1)
│   ├── config/
│   │   ├── db.js                # Koneksi PostgreSQL Pool
│   │   └── metrics.js           # Metrik Prometheus
│   ├── middleware/
│   │   ├── auth.js              # Middleware autentikasi & admin (sengaja rentan)
│   │   └── errorHandler.js      # Error handler pembocor stack trace
│   ├── routes/                  # Route auth, products, cart, orders, admin, system
│   └── utils/                   # Hashing MD5 & helper format/keranjang
├── tests/                       # Unit test Jest + Supertest
└── views/                       # Template HTML berbasis EJS
```

---

## Cara Menjalankan Aplikasi di Lokal

### 1. Prasyarat
- **Node.js** (disarankan v20+ / v24+) dan **npm**
- **PostgreSQL** berjalan di lokal (`127.0.0.1:5432`)

### 2. Instalasi Dependensi
```bash
npm install
```

### 3. Konfigurasi Environment Variable
Salin file [`.env.example`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/.env.example) menjadi `.env`, lalu sesuaikan nilainya di lokal Anda (jangan pernah meng-commit `.env` ke repository):

```bash
cp .env.example .env
```
*(Di Windows PowerShell, gunakan `Copy-Item .env.example .env`)*

Pastikan variabel berikut terisi di `.env`:
- `HOST=127.0.0.1` dan `PORT=3000`
- `SESSION_SECRET=<string_acak_lokal_anda>`
- `DB_HOST=127.0.0.1`, `DB_PORT=5432`, `DB_NAME=nutech_digital`, `DB_USER=<user_postgres>`, `DB_PASSWORD=<password_postgres_anda>`
- Opsional untuk data dummy user saat seeding: `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`

### 4. Siapkan Database & Data Dummy
Pastikan layanan PostgreSQL sudah berjalan di `127.0.0.1:5432`, lalu buat user dan database `nutech_digital` menggunakan `psql`:

```bash
# Masuk ke PostgreSQL sebagai superuser (Linux/macOS) atau gunakan SQL Shell (psql) di Windows
psql -U postgres -h 127.0.0.1 -p 5432
```

Di dalam prompt `psql`, jalankan perintah berikut (ganti `<password_postgres_anda>` sesuai nilai `DB_PASSWORD` pada file `.env` Anda):

```sql
CREATE USER nutech_user WITH PASSWORD '<password_postgres_anda>';
CREATE DATABASE nutech_digital OWNER nutech_user;
GRANT ALL PRIVILEGES ON DATABASE nutech_digital TO nutech_user;
\c nutech_digital
GRANT ALL ON SCHEMA public TO nutech_user;
\q
```

Setelah database siap, jalankan inisialisasi skema & seeding data dummy menggunakan skrip dari `package.json`:

```bash
npm run seed
```

Skrip [`db/seed.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/db/seed.js) akan mengeksekusi [`db/init.sql`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/db/init.sql) untuk membuat tabel (`users`, `products`, `reviews`, `orders`, `order_items`), mengisi 6 produk dummy + 1 review dummy, serta membuat akun dummy jika variabel `SEED_*` diisi di `.env`.

> **Alternatif manual via `psql` (hanya skema & 6 produk dummy):**
> ```bash
> psql -U nutech_user -h 127.0.0.1 -p 5432 -d nutech_digital -f db/init.sql
> ```

Anda juga tetap dapat mendaftarkan akun baru langsung melalui halaman `/register`.

### 5. Jalankan Aplikasi
Mode standar (`node src/server.js`):
```bash
npm start
```
Mode pengembangan dengan auto-reload (`node --watch src/server.js`):
```bash
npm run dev
```
Aplikasi berjalan pada host dan port default `127.0.0.1:3000` (sesuai `HOST` dan `PORT` di `.env` / [`src/server.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/server.js)):
- Halaman utama: `http://127.0.0.1:3000/` atau `http://127.0.0.1:3000/products`
- Healthcheck: `http://127.0.0.1:3000/health`
- Prometheus metrics: `http://127.0.0.1:3000/metrics`

### 6. Menjalankan Unit Test & Coverage
Unit test menggunakan Jest dan Supertest dengan mocking pada layer PostgreSQL sehingga dapat dijalankan tanpa database aktif:
```bash
npm test
```
Untuk mode CI (`jest --coverage --ci --reporters=default`):
```bash
npm run test:ci
```
Hasil pengujian: **5 test suites, 28 tests passed**, dengan total statement coverage **92.12%** (batas minimum di `package.json`: 70%).

---

## Penjelasan Semua Kerentanan yang Ada

Dokumentasi teknis lengkap beserta contoh payload perbaikan juga tersedia di [`docs/VULNERABILITIES.md`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/docs/VULNERABILITIES.md). Berikut penjelasan ke-12 kerentanan yang sengaja ditanamkan:

### 1. SQL Injection pada Login (`A03:2021 - Injection` / `CWE-89`)
- **Lokasi:** [`src/routes/auth.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/auth.js) pada `POST /login`.
- **Penyebab:** Input `email` dan `passwordHash` digabung langsung ke string query SQL (`"SELECT ... WHERE email = '" + email + "' ..."`), bukan menggunakan parameterized query.
- **Dampak & Uji Lokal:** Penyerang dapat mem-bypass login tanpa mengetahui password dengan mengisi email `' OR '1'='1' -- ` sehingga langsung masuk sebagai user pertama di tabel `users`.
- **Perbaikan:** Gunakan parameterized query `db.query('... WHERE email = $1', [email])` dan verifikasi password dengan `bcrypt`/`argon2`.

### 2. SQL Injection pada Pencarian Produk (`A03:2021 - Injection` / `CWE-89`)
- **Lokasi:** [`src/routes/products.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/products.js) pada `GET /products?q=...`.
- **Penyebab:** Parameter query `q` disisipkan langsung ke klausa `ILIKE '%...%'` melalui konkatenasi string.
- **Dampak & Uji Lokal:** Memungkinkan ekstraksi data tabel lain (seperti `users`) melalui teknik `UNION SELECT`, misalnya `?q=' UNION SELECT 1, email, password_hash, 0, 0, role, '' FROM users --`, atau memicu error SQL untuk membaca struktur database.
- **Perbaikan:** Gunakan placeholder `$1` dengan nilai `` [`%${q}%`] ``.

### 3. Reflected XSS (`A03:2021 - Injection` / `CWE-79`)
- **Lokasi:** [`src/routes/products.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/products.js) dan [`views/products.ejs`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/views/products.ejs).
- **Penyebab:** Nilai `searchQuery` dirender menggunakan tag EJS unescaped `<%- searchQuery %>`.
- **Dampak & Uji Lokal:** Mengakses `http://127.0.0.1:3000/products?q=<script>alert('XSS')</script>` akan mengeksekusi JavaScript arbitrer di browser pengguna.
- **Perbaikan:** Ganti `<%- searchQuery %>` menjadi `<%= searchQuery %>` agar EJS otomatis melakukan HTML escaping, dan aktifkan header `Content-Security-Policy`.

### 4. Stored XSS pada Ulasan Produk (`A03:2021 - Injection` / `CWE-79`)
- **Lokasi:** [`src/routes/products.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/products.js) (`POST /products/:id/reviews`) dan [`views/product-detail.ejs`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/views/product-detail.ejs).
- **Penyebab:** Kolom `reviewer_name` dan `comment` disimpan tanpa sanitasi lalu ditampilkan dengan `<%- review.reviewer_name %>` dan `<%- review.comment %>`. Ditambah lagi cookie session diset `httpOnly: false` di [`src/app.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/app.js).
- **Dampak & Uji Lokal:** Mengirim ulasan berisi `<img src=x onerror="alert(document.cookie)">` akan mengeksekusi script bagi setiap pengunjung halaman produk tersebut dan memungkinkan pencurian session cookie.
- **Perbaikan:** Gunakan `<%= ... %>` di template EJS, sanitasi input di backend, aktifkan `cookie.httpOnly: true`, dan terapkan CSP.

### 5. IDOR (Insecure Direct Object Reference) pada Pesanan (`A01:2021 - Broken Access Control` / `CWE-639`)
- **Lokasi:** [`src/routes/orders.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/orders.js) pada `GET /orders/:id`.
- **Penyebab:** Route hanya mengecek apakah user sudah login (`requireAuth`), tetapi mengambil data pesanan berdasarkan `:id` tanpa memeriksa `order.user_id === req.session.user.id`.
- **Dampak & Uji Lokal:** User A yang login dapat mengganti ID di URL (misalnya `/orders/1`, `/orders/2`) untuk melihat alamat pengiriman, email, dan item belanja milik pengguna lain.
- **Perbaikan:** Tambahkan filter kepemilikan `AND o.user_id = $2` (atau izinkan akses lintas user hanya jika `role === 'admin'`).

### 6. Broken Access Control di Halaman Admin (`A01:2021 - Broken Access Control` / `CWE-284 / CWE-862`)
- **Lokasi:** [`src/middleware/auth.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/middleware/auth.js) (`requireAdmin`) dan [`src/routes/admin.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/admin.js).
- **Penyebab:** Fungsi `requireAdmin` hanya memeriksa apakah `req.session.user` ada, tanpa memverifikasi `req.session.user.role === 'admin'`.
- **Dampak & Uji Lokal:** Pengguna biasa (`role: 'customer'`) yang mendaftar lewat `/register` dapat langsung mengakses `http://127.0.0.1:3000/admin`, menambah/menghapus produk, serta mengubah status pesanan milik siapa saja.
- **Perbaikan:** Periksa `if (req.session.user.role !== 'admin') return res.status(403).send('Forbidden');` di dalam `requireAdmin`.

### 7. Hashing Password Lemah dengan MD5 (`A02:2021 - Cryptographic Failures` / `CWE-328`)
- **Lokasi:** [`src/utils/crypto.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/utils/crypto.js) (`hashPasswordMD5`), dipanggil di [`src/routes/auth.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/auth.js).
- **Penyebab:** Password di-hash menggunakan algoritma MD5 tanpa salt dan tanpa key-stretching.
- **Dampak & Uji Lokal:** Password identik menghasilkan hash 32-karakter heksadesimal yang sama persis di tabel `users`, sehingga sangat rentan terhadap serangan rainbow table dan brute-force GPU berkecepatan tinggi.
- **Perbaikan:** Gunakan algoritma password hashing modern yang memiliki salt otomatis dan work factor adaptif seperti `bcrypt` atau `argon2id`.

### 8. Tanpa CSRF Token (`A01:2021` / `CWE-352`)
- **Lokasi:** [`src/app.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/app.js) dan seluruh form `POST` di `views/*.ejs` (`/login`, `/register`, `/cart/*`, `/checkout`, `/products/:id/reviews`, `/admin/*`).
- **Penyebab:** Tidak ada validasi anti-CSRF token (synchronizer token maupun double-submit cookie) pada request pengubah state.
- **Dampak & Uji Lokal:** Situs eksternal berbahaya dapat mengirimkan form tersembunyi `POST` atas nama korban yang sedang login (misalnya menghapus produk admin atau memaksa checkout).
- **Perbaikan:** Tambahkan middleware proteksi CSRF, sertakan hidden token `_csrf` di setiap form `POST`, dan perketat `cookie.sameSite`.

### 9. Tanpa Rate Limit (`A07:2021 - Identification & Authentication Failures` / `CWE-307`)
- **Lokasi:** [`src/app.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/app.js) dan [`src/routes/auth.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/auth.js).
- **Penyebab:** Tidak ada pembatasan frekuensi permintaan HTTP pada endpoint sensitif seperti `/login` dan `/register`.
- **Dampak & Uji Lokal:** Mengirim puluhan hingga ribuan request `POST /login` berurutan tidak pernah diblokir (`429 Too Many Requests`), sehingga memudahkan brute-force password dan credential stuffing.
- **Perbaikan:** Gunakan `express-rate-limit` secara global dan terapkan batas ketat pada endpoint autentikasi.

### 10. Error Membocorkan Stack Trace (`A05:2021 - Security Misconfiguration` / `CWE-209`)
- **Lokasi:** [`src/middleware/errorHandler.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/middleware/errorHandler.js) dan [`views/error.ejs`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/views/error.ejs).
- **Penyebab:** Error handler mengirim `err.message`, path request, dan `err.stack` langsung ke respons HTML maupun JSON.
- **Dampak & Uji Lokal:** Mengakses URL invalid seperti `/products/abc` atau `/tidak-ada` menampilkan path file server, modul internal, hingga detail error query SQL.
- **Perbaikan:** Pada lingkungan produksi, catat detail error hanya di log server dan tampilkan pesan error umum tanpa `stack` ke klien.

### 11. Security Header Hilang (`A05:2021 - Security Misconfiguration` / `CWE-693`)
- **Lokasi:** [`src/app.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/app.js).
- **Penyebab:** Tidak menggunakan middleware `helmet` dan tidak menonaktifkan `x-powered-by`.
- **Dampak & Uji Lokal:** Header `X-Powered-By: Express` terekspos (memudahkan fingerprinting teknologi), sementara header pelindung seperti `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, dan `Referrer-Policy` tidak dikirim.
- **Perbaikan:** Pasang `helmet()` dan `app.disable('x-powered-by')`.

### 12. Dependency Versi Lama dengan CVE (`A06:2021 - Vulnerable and Outdated Components` / `CWE-1104`)
- **Lokasi:** [`package.json`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/package.json) (`"lodash": "4.17.15"`) dan [`src/utils/format.js`](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/utils/format.js).
- **Penyebab:** Memasang `lodash` versi `4.17.15` yang memiliki beberapa CVE terdokumentasi (`CVE-2020-8203` Prototype Pollution, `CVE-2021-23337` Command Injection, `CVE-2020-28500` ReDoS).
- **Dampak & Uji Lokal:** Pemindai SCA seperti `npm audit`, Trivy, atau Snyk akan mendeteksi kerentanan tingkat High pada dependency tree.
- **Perbaikan:** Perbarui ke `lodash >= 4.17.21` atau ganti dengan fungsi bawaan JavaScript modern.
