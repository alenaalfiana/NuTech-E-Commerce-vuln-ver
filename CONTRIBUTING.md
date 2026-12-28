# Panduan Kontribusi — NuTech Digital

Terima kasih telah berkontribusi pada proyek **NuTech Digital**. Dokumen ini mengatur alur kerja Git (GitFlow), konvensi pesan commit, proses Pull Request, serta standar keamanan pengembangan di lingkungan lab DevSecOps.

---

## 1. Alur Branch (GitFlow)

Repositori ini menggunakan struktur branch **GitFlow**:

| Branch | Fungsi | Sumber Pembuatan | Target Merge |
|--------|--------|------------------|--------------|
| `main` | Kode stabil siap rilis / produksi | Inisialisasi awal | — (hanya menerima merge dari `develop` atau `hotfix/*`) |
| `develop` | Integrasi fitur terbaru (staging) | `main` | `main` |
| `feature/<nama>` | Pengembangan fitur, test, atau konfigurasi baru | `develop` terbaru | `develop` |
| `release/<versi>` | Stabilisasi rilis & pembaruan dokumentasi rilis | `develop` | `main` & `develop` |
| `hotfix/<nama>` | Perbaikan darurat di produksi | `main` | `main` & `develop` |

### Aturan Wajib Branch
- **Selalu buat branch baru dari `develop` terbaru:**
  ```bash
  git checkout develop
  git pull origin develop
  git checkout -b feature/<nama-fitur>
  ```
- **Dilarang push langsung** ke `main` maupun `develop`. Semua perubahan harus melalui **Pull Request (PR)**.
- **Dilarang melakukan `force push`** (`git push --force`) dan **dilarang squash merge** agar riwayat commit per langkah tetap terlacak.
- **Jangan mengubah `git config user.name` / `user.email`** atau melakukan commit atas nama orang lain.

---

## 2. Konvensi Pesan Commit (Conventional Commits)

Setiap commit harus menggunakan format **Conventional Commits**:

```text
<type>(<scope opsional>): <deskripsi singkat dalam huruf kecil>
```

### Daftar Tipe Commit yang Digunakan
- `feat`: Penambahan fitur atau fungsionalitas aplikasi baru.
- `fix`: Perbaikan bug atau kesalahan logika.
- `test`: Penambahan atau pembaruan unit test / konfigurasi coverage.
- `docs`: Perubahan dokumentasi (`README.md`, `CONTRIBUTING.md`, diagram arsitektur, catatan bukti).
- `build`: Perubahan sistem build, Docker, `docker-compose`, atau dependensi.
- `ci`: Perubahan pipeline CI/CD (`Jenkinsfile`, skrip Trivy, otomasi).
- `chore`: Pemeliharaan proyek (template PR, `CODEOWNERS`, `.gitignore`, dsb.).
- `refactor`: Perbaikan struktur kode tanpa mengubah perilaku fungsional.

### Contoh Pesan Commit yang Valid
- `feat: aplikasi awal NuTech e-commerce`
- `test: tambah kasus login/register yang belum diuji`
- `test: tambah kasus pesanan/admin, set coverageThreshold Jest 70%`
- `docs: panduan GitFlow dan konvensi commit (CONTRIBUTING.md)`
- `build: Dockerfile multi-stage dengan base alpine`
- `ci: Jenkinsfile declarative stage Checkout dan Build`
- `chore: tambah template PR dan CODEOWNERS`

---

## 3. Alur Pull Request & Branch Protection

Sebelum mengajukan Pull Request ke `develop` atau `main`, pastikan hal-hal berikut terpenuhi:
1. Seluruh unit test lulus dan memenuhi batas minimum **coverage ≥ 70%** (`npm test`).
2. Tidak ada file sensitif (`.env`, kunci privat `*.key`/`*.pem`, kredensial asli) yang ter-stage; lakukan verifikasi dengan `gitleaks`.
3. Deskripsi Pull Request diisi sesuai template PR yang tersedia.
4. Persetujuan (*review approval*) dari pemilik kode (`CODEOWNERS`) diperoleh sebelum merge.
5. Status check pada GitHub (Branch Protection untuk `main` dan `develop`) dalam kondisi hijau.

---

## 4. Ketentuan Khusus Lab DevSecOps
- Aplikasi ini **sengaja memiliki kerentanan** yang didokumentasikan di [`docs/VULNERABILITIES.md`](docs/VULNERABILITIES.md) untuk keperluan praktikum keamanan.
- **Jangan memperbaiki kerentanan yang disengaja** tanpa instruksi eksplisit pada tahap terkait.
- Jangan menaruh password, token, atau secret asli di source code maupun image; gunakan environment variable melalui `.env` lokal (berdasarkan [`.env.example`](.env.example)).
- Pastikan seluruh port layanan tetap hanya bind ke `127.0.0.1` pada lingkungan lokal/staging.
