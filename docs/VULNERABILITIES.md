# Dokumentasi Kerentanan Sengaja — NuTech Digital

> **PERINGATAN:** Aplikasi ini **sengaja dibuat rentan** untuk keperluan latihan DevSecOps di lingkungan lokal/staging menggunakan data dummy. Jangan pernah men-deploy konfigurasi ini ke internet publik atau menggunakan data asli.

---

## Ringkasan Kerentanan

| No | Kerentanan | Lokasi | Kategori OWASP Top 10 (2021) |
|----|------------|--------|------------------------------|
| 1 | SQL Injection (Login) | `src/routes/auth.js` (`POST /login`) | A03:2021 - Injection |
| 2 | SQL Injection (Search Produk) | `src/routes/products.js` (`GET /products`) | A03:2021 - Injection |
| 3 | Reflected XSS | `src/routes/products.js`, `views/products.ejs` | A03:2021 - Injection |
| 4 | Stored XSS | `src/routes/products.js`, `views/product-detail.ejs` | A03:2021 - Injection |
| 5 | IDOR pada Pesanan | `src/routes/orders.js` (`GET /orders/:id`) | A01:2021 - Broken Access Control |
| 6 | Broken Access Control di Admin | `src/middleware/auth.js`, `src/routes/admin.js` | A01:2021 - Broken Access Control |
| 7 | Hashing Password Lemah (MD5) | `src/utils/crypto.js` (`hashPasswordMD5`) | A02:2021 - Cryptographic Failures |
| 8 | Tanpa CSRF Token | `src/app.js`, semua form POST di `views/*.ejs` | A01:2021 / CWE-352 |
| 9 | Tanpa Rate Limit | `src/app.js`, `src/routes/auth.js` | A07:2021 - Identification & Authentication Failures |
| 10 | Error Membocorkan Stack Trace | `src/middleware/errorHandler.js`, `views/error.ejs` | A05:2021 - Security Misconfiguration |
| 11 | Security Header Hilang | `src/app.js` | A05:2021 - Security Misconfiguration |
| 12 | Dependency Lama dengan CVE (`lodash@4.17.15`) | `package.json`, `src/utils/format.js` | A06:2021 - Vulnerable and Outdated Components |

---

## Detail Setiap Kerentanan

### 1. SQL Injection pada Login
- **Lokasi:** [src/routes/auth.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/auth.js) pada handler `POST /login` (penggabungan string langsung pada query SQL `email` dan `passwordHash`).
- **Kategori OWASP:** A03:2021 – Injection (CWE-89).
- **Cara Uji di Lokal:**
  1. Buka `http://127.0.0.1:3000/login` (atau via Nginx di tahap berikutnya).
  2. Pada kolom **Email**, masukkan payload `' OR '1'='1' -- ` dan isi password sembarang.
  3. Atau gunakan `curl`:
     ```bash
     curl -i -X POST http://127.0.0.1:3000/login \
       -d "email=' OR '1'='1' -- &password=x"
     ```
  4. Aplikasi akan meloloskan autentikasi dan masuk sebagai user pertama di tabel `users` (umumnya akun admin).
- **Cara Memperbaiki:**
  Gunakan *parameterized query* (prepared statements) dari `pg`:
  ```js
  const result = await db.query(
    'SELECT id, name, email, password_hash, role FROM users WHERE email = $1 LIMIT 1',
    [email]
  );
  ```

### 2. SQL Injection pada Pencarian Produk
- **Lokasi:** [src/routes/products.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/products.js) pada `listProductsHandler` (`GET /products?q=...`).
- **Kategori OWASP:** A03:2021 – Injection (CWE-89).
- **Cara Uji di Lokal:**
  1. Akses URL:
     ```text
     http://127.0.0.1:3000/products?q=' UNION SELECT 1, email, password_hash, 0, 0, role, '' FROM users --
     ```
  2. Atau uji error-based SQLi dengan `q='` untuk memicu error SQL PostgreSQL yang juga membocorkan struktur query/stack trace.
- **Cara Memperbaiki:**
  Gunakan parameterized query dengan `ILIKE $1`:
  ```js
  const result = await db.query(
    'SELECT id, name, category, price, stock, description, image_url FROM products WHERE name ILIKE $1 OR category ILIKE $1 OR description ILIKE $1 ORDER BY id ASC',
    [`%${q}%`]
  );
  ```

### 3. Reflected XSS (Cross-Site Scripting)
- **Lokasi:** [src/routes/products.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/products.js) dan [views/products.ejs](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/views/products.ejs) (`<%- searchQuery %>`).
- **Kategori OWASP:** A03:2021 – Injection (CWE-79).
- **Cara Uji di Lokal:**
  1. Buka URL berikut di browser lokal:
     ```text
     http://127.0.0.1:3000/products?q=<script>alert('Reflected-XSS')</script>
     ```
  2. Script JavaScript akan dieksekusi di browser karena tag `<%- ... %>` di EJS tidak melakukan HTML escaping.
- **Cara Memperbaiki:**
  Ganti `<%- searchQuery %>` menjadi `<%= searchQuery %>` di `views/products.ejs`, serta terapkan header `Content-Security-Policy` yang membatasi inline script.

### 4. Stored XSS (Cross-Site Scripting)
- **Lokasi:** [src/routes/products.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/products.js) (`POST /products/:id/reviews`) dan [views/product-detail.ejs](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/views/product-detail.ejs) (`<%- review.reviewer_name %>` dan `<%- review.comment %>`).
- **Kategori OWASP:** A03:2021 – Injection (CWE-79).
- **Cara Uji di Lokal:**
  1. Buka halaman detail produk, misalnya `http://127.0.0.1:3000/products/1`.
  2. Kirim ulasan dengan komentar:
     ```html
     <img src=x onerror="alert('Stored-XSS: ' + document.cookie)">
     ```
  3. Setiap pengunjung yang membuka `/products/1` akan mengeksekusi script tersebut (dan karena cookie session tidak memakai `httpOnly`, `document.cookie` juga terbaca).
- **Cara Memperbaiki:**
  Gunakan `<%= review.reviewer_name %>` dan `<%= review.comment %>` di EJS, lakukan sanitasi input di server, aktifkan `cookie.httpOnly: true`, dan pasang CSP header.

### 5. IDOR (Insecure Direct Object Reference) pada Pesanan
- **Lokasi:** [src/routes/orders.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/orders.js) pada `GET /orders/:id`.
- **Kategori OWASP:** A01:2021 – Broken Access Control (CWE-639).
- **Cara Uji di Lokal:**
  1. Daftar/login sebagai User A dan buat pesanan (misal mendapat `/orders/1`).
  2. Daftar/login sebagai User B di sesi/browser lain.
  3. Akses langsung `http://127.0.0.1:3000/orders/1` sebagai User B.
  4. Detail pesanan User A (nama penerima, alamat pengiriman, email, dan item) tetap tampil.
- **Cara Memperbaiki:**
  Filter query berdasarkan pemilik pesanan (`user_id`):
  ```sql
  WHERE o.id = $1 AND o.user_id = $2
  ```
  dengan parameter `[orderId, req.session.user.id]` (atau izinkan hanya jika `req.session.user.role === 'admin'`).

### 6. Broken Access Control di Halaman Admin
- **Lokasi:** [src/middleware/auth.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/middleware/auth.js) (`requireAdmin`) dan [src/routes/admin.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/admin.js).
- **Kategori OWASP:** A01:2021 – Broken Access Control (CWE-284 / CWE-862).
- **Cara Uji di Lokal:**
  1. Daftar akun baru melalui `/register` (otomatis mendapat role `customer`).
  2. Akses `http://127.0.0.1:3000/admin`.
  3. User dengan role `customer` dapat masuk ke panel admin, menambah/menghapus produk, dan mengubah status pesanan pengguna lain.
- **Cara Memperbaiki:**
  Verifikasi role pada middleware `requireAdmin`:
  ```js
  if (!req.session || !req.session.user) return res.redirect('/login');
  if (req.session.user.role !== 'admin') return res.status(403).send('Forbidden');
  return next();
  ```

### 7. Hashing Password Lemah (MD5)
- **Lokasi:** [src/utils/crypto.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/utils/crypto.js) (`hashPasswordMD5`), digunakan di [src/routes/auth.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/auth.js).
- **Kategori OWASP:** A02:2021 – Cryptographic Failures (CWE-328).
- **Cara Uji di Lokal:**
  1. Daftar akun baru dengan password tertentu (misalnya `rahasia123`).
  2. Periksa kolom `password_hash` di tabel `users` PostgreSQL; panjangnya 32 karakter heksadesimal (hash MD5 tanpa salt), sehingga password yang sama menghasilkan hash identik dan mudah dipecahkan dengan rainbow table atau GPU cracking.
- **Cara Memperbaiki:**
  Gunakan algoritma password hashing adaptif yang memiliki salt otomatis seperti `bcrypt` atau `argon2` (`argon2id`).

### 8. Tanpa CSRF Token
- **Lokasi:** [src/app.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/app.js) dan seluruh form `POST` di `views/*.ejs` (`/login`, `/register`, `/cart/*`, `/checkout`, `/products/:id/reviews`, `/admin/*`).
- **Kategori OWASP:** A01:2021 – Broken Access Control / CWE-352 (Cross-Site Request Forgery).
- **Cara Uji di Lokal:**
  1. Login di browser pada `http://127.0.0.1:3000`.
  2. Buat file HTML lokal berisi form tersembunyi yang auto-submit `POST` ke `http://127.0.0.1:3000/cart/add` atau `http://127.0.0.1:3000/admin/products/1/delete`.
  3. Permintaan akan diproses oleh server karena tidak ada validasi CSRF token maupun `SameSite=Strict`.
- **Cara Memperbaiki:**
  Tambahkan mekanisme proteksi CSRF (misalnya double-submit cookie atau synchronizer token di session) serta set `cookie.sameSite: 'strict'` / `'lax'` yang konsisten.

### 9. Tanpa Rate Limit
- **Lokasi:** [src/app.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/app.js) dan [src/routes/auth.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/routes/auth.js).
- **Kategori OWASP:** A07:2021 – Identification and Authentication Failures (CWE-307).
- **Cara Uji di Lokal:**
  1. Kirim ratusan request beruntun ke `/login`:
     ```bash
     for i in $(seq 1 50); do curl -s -o /dev/null -w "%{http_code}\n" -X POST http://127.0.0.1:3000/login -d "email=admin@nutech.local&password=test$i"; done
     ```
  2. Semua request mendapat respon `401` tanpa pernah dibatasi (`429 Too Many Requests`).
- **Cara Memperbaiki:**
  Pasang `express-rate-limit` secara global dan terapkan batas lebih ketat (misalnya 5–10 percobaan per 15 menit) pada endpoint `/login` dan `/register`.

### 10. Error Membocorkan Stack Trace
- **Lokasi:** [src/middleware/errorHandler.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/middleware/errorHandler.js) dan [views/error.ejs](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/views/error.ejs).
- **Kategori OWASP:** A05:2021 – Security Misconfiguration (CWE-209).
- **Cara Uji di Lokal:**
  1. Akses URL tidak valid seperti `http://127.0.0.1:3000/products/abc` atau `http://127.0.0.1:3000/tidak-ada`.
  2. Halaman error menampilkan stack trace lengkap beserta path file internal server.
  3. Mengirim header `Accept: application/json` juga mengembalikan JSON berisi field `stack`.
- **Cara Memperbaiki:**
  Pada mode produksi (`NODE_ENV=production`), catat stack trace hanya ke logger server dan tampilkan pesan error generik ke pengguna tanpa `err.stack`.

### 11. Security Header Hilang
- **Lokasi:** [src/app.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/app.js).
- **Kategori OWASP:** A05:2021 – Security Misconfiguration (CWE-693).
- **Cara Uji di Lokal:**
  1. Jalankan:
     ```bash
     curl -I http://127.0.0.1:3000/products
     ```
  2. Terlihat header `X-Powered-By: Express` masih terekspos, sedangkan header keamanan seperti `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, dan `Referrer-Policy` tidak ada.
- **Cara Memperbaiki:**
  Pasang middleware `helmet()` di `src/app.js` dan aktifkan `app.disable('x-powered-by')`.

### 12. Dependency Versi Lama dengan CVE (`lodash@4.17.15`)
- **Lokasi:** [package.json](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/package.json) dan digunakan di [src/utils/format.js](file:///c:/Users/alena/Downloads/Ecommerce%20-%20NuTech/src/utils/format.js).
- **Kategori OWASP:** A06:2021 – Vulnerable and Outdated Components (CWE-1104 / Prototype Pollution & Command Injection).
- **CVE Terkait:**
  - `CVE-2020-8203` (Prototype Pollution pada `_.zipObjectDeep` / fungsi merge utilitas)
  - `CVE-2021-23337` (Command Injection pada `_.template`)
  - `CVE-2020-28500` (ReDoS)
- **Cara Uji di Lokal:**
  1. Jalankan `npm audit` di direktori proyek; npm akan melaporkan kerentanan tingkat High/Critical pada `lodash@4.17.15`.
  2. Pemindai container/SCA seperti Trivy atau Snyk juga akan menandai `lodash@4.17.15`.
- **Cara Memperbaiki:**
  Upgrade `lodash` ke versi aman terbaru (`>= 4.17.21`) dengan `npm install lodash@latest` atau ganti dengan fitur standar JavaScript modern.
