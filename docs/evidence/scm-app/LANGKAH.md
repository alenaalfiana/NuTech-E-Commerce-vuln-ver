# Catatan Langkah & Bukti — Bagian `scm-app` (`feature/scm-app`)

Branch dasar: `develop`  
Branch kerja: `feature/scm-app`

---

## Commit 1 — `test: tambah kasus login/register yang belum diuji`
- **File diubah:** `tests/auth.test.js`
- **Ringkasan perubahan:**
  - Menambah kasus `POST /register` saat field `password` tidak dikirim (`400`).
  - Memverifikasi trimming input `name` & `email` serta pembentukan session cookie pada `POST /register`.
  - Menambah kasus error database umum (`500`) pada `POST /register` dan `POST /login`.
  - Menambah kasus `POST /login` dengan kredensial valid beserta verifikasi session user di `GET /products`, dan kasus field kosong (`401`).
  - Memverifikasi `GET /logout` benar-benar mengakhiri sesi aktif pengguna.
- **Hasil tes:** 5 test suites passed, 31 tests passed (`92.72%` statements, `src/routes/auth.js` `91.3%` statements / `78.94%` branches).
- **Bukti terminal:** [`docs/evidence/scm-app/01-test-login-register.txt`](01-test-login-register.txt)
- **Screenshot manual (setelah seluruh 5 commit bagian `scm-app` selesai / saat PR):**
  - Screenshot hasil test + coverage, daftar branch, branch protection, dan Pull Request.

---

## Commit 2 — `test: tambah kasus pesanan/admin, set coverageThreshold Jest 70%`
- **File diubah:** `tests/cart_orders.test.js`, `tests/admin_system.test.js` (serta verifikasi `coverageThreshold` 70% pada `package.json`)
- **Ringkasan perubahan:**
  - `tests/cart_orders.test.js`: menambah 3 blok test baru untuk akses `/orders` dan `/orders/:id` tanpa login (`302`), tampilan riwayat pesanan kosong, ID non-positif (`/orders/0` -> `400`), serta error database pada `/orders` dan `/orders/:id` (`500`).
  - `tests/admin_system.test.js`: menambah 3 blok test baru untuk proteksi redirect `/login` pada seluruh endpoint `POST /admin/*`, validasi field wajib (`400`) & nilai default field opsional pada `POST /admin/products`, serta error database (`500`) pada `GET /admin`, `POST /admin/products`, `POST /admin/products/:id/delete`, dan `POST /admin/orders/:id/status`.
- **Hasil tes:** 5 test suites passed, 37 tests passed (`95.45%` statements, `src/routes/orders.js` & `src/routes/admin.js` masing-masing `100%`).
- **Bukti terminal:** [`docs/evidence/scm-app/02-test-orders-admin-coverage.txt`](02-test-orders-admin-coverage.txt)

---

## Commit 3 — `docs: panduan GitFlow dan konvensi commit (CONTRIBUTING.md)`
- **File dibuat:** `CONTRIBUTING.md`
- **Ringkasan perubahan:**
  - Mendokumentasikan aturan GitFlow (`main`, `develop`, `feature/*`, `release/*`, `hotfix/*`), larangan push langsung ke `main`/`develop`, larangan force push/squash, serta kewajiban pembuatan branch dari `develop` terbaru.
  - Menetapkan konvensi pesan commit (Conventional Commits) beserta contoh yang sesuai dengan proyek NuTech Digital.
  - Menjelaskan alur Pull Request, Branch Protection, dan ketentuan keamanan lab DevSecOps (tidak membocorkan `.env`/secret, bind `127.0.0.1`, dan menjaga kerentanan latihan).
- **Bukti terminal:** [`docs/evidence/scm-app/03-contributing-check.txt`](03-contributing-check.txt)

---

## Commit 4 — `chore: template PR dan CODEOWNERS`
- **File dibuat:** `.github/CODEOWNERS`, `.github/pull_request_template.md`
- **Ringkasan perubahan:**
  - Menetapkan `@alenaalfiana` sebagai pemilik kode global (`* @alenaalfiana`) di `.github/CODEOWNERS`.
  - Menambahkan `.github/pull_request_template.md` berisi ringkasan perubahan, jenis perubahan, dan checklist DevSecOps & GitFlow.
- **Bukti terminal:** [`docs/evidence/scm-app/04-pr-template-codeowners.txt`](04-pr-template-codeowners.txt)

---

## Commit 5 — `docs: diagram arsitektur di docs/architecture.md`
- **File dibuat/dimasukkan:** `docs/architecture.md` dan seluruh folder bukti `docs/evidence/scm-app/`
- **Ringkasan perubahan:**
  - Membuat `docs/architecture.md` berisi diagram Mermaid untuk arsitektur aplikasi & alur request saat ini, roadmap arsitektur DevSecOps (Docker, Jenkins, Ansible, Prometheus/Grafana, ELK), serta alur GitFlow.
  - Memindai folder `docs/evidence/scm-app/` menggunakan `gitleaks` untuk memastikan tidak ada secret sebelum di-commit.
- **Bukti terminal:**
  - [`docs/evidence/scm-app/05-architecture-test.txt`](05-architecture-test.txt)
  - [`docs/evidence/scm-app/05-git-branches.txt`](05-git-branches.txt)
  - [`docs/evidence/scm-app/05-gitleaks-evidence.txt`](05-gitleaks-evidence.txt)

---

## Daftar Screenshot Manual yang Perlu Diambil (Bagian `scm-app`)
Simpan ke folder `docs/evidence/scm-app/` dengan nama berikut:
1. `06-test-coverage.png` — Screenshot terminal hasil `npm test` (37 tests passed & tabel coverage ≥ 70%) atau halaman `coverage/lcov-report/index.html` di browser.
2. `07-github-branches.png` — Screenshot daftar branch di GitHub (`main`, `develop`, `feature/scm-app`).
3. `08-branch-protection.png` — Screenshot pengaturan Branch Protection Rules di GitHub (untuk `main` / `develop`).
4. `09-pull-request.png` — Screenshot halaman Pull Request `feature/scm-app` ke `develop` di GitHub (menampilkan template PR & review/CODEOWNERS).

