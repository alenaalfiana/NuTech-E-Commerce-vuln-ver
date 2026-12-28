# Catatan Langkah & Bukti — Bagian `jenkins` (`feature/jenkins`)

Branch dasar: `develop` (`dbd1673`, setelah merge PR `feature/scm-app` dan `feature/docker`)  
Branch kerja: `feature/jenkins`  
Jenkins lokal: `http://127.0.0.1:8082` (container `nutech-jenkins`, image `jenkins/jenkins:lts-jdk17`)

---

## Commit 1 — `ci: Jenkinsfile declarative, stage Checkout dan Build`
- **File dibuat:** `Jenkinsfile`
- **Ringkasan perubahan:**
  - Membuat pipeline deklaratif dasar (`Jenkinsfile`) dengan tool `nodejs 'NodeJS-20'`.
  - Menambahkan stage `Checkout` (`checkout scm` dan verifikasi commit terakhir) serta stage `Build` (`npm ci` dan `npm run build` menggunakan `esbuild` menghasilkan `dist/server.js`).
  - Menyediakan placeholder komentar untuk stage `SonarQube Analysis` & `Quality Gate` yang akan ditambahkan pada tahap berikutnya.
- **Bukti terminal:** [`docs/evidence/jenkins/01-develop-test-and-jenkins-setup.txt`](01-develop-test-and-jenkins-setup.txt)

---

## Commit 2 — `ci: stage Unit Test (coverage 70%) dan Archive`
- **File diubah:** `Jenkinsfile`
- **Ringkasan perubahan:**
  - Menambahkan stage `Unit Test` yang menjalankan `npm run test:ci` (`jest --coverage --ci --reporters=default`) dengan ambang batas minimum coverage 70% (`coverageThreshold` di `package.json`).
  - Menambahkan stage `Archive` untuk mengarsipkan artefak hasil build (`dist/server.js`), template (`views/**`), aset statis (`public/**`), manifest (`package.json`, `package-lock.json`), dan laporan coverage (`coverage/**`) dengan `fingerprint: true`.
  - Mempertahankan placeholder untuk stage `SonarQube Analysis` & `Quality Gate` setelah `Unit Test`.
- **Bukti terminal:** [`docs/evidence/jenkins/02-unit-test-and-archive.txt`](02-unit-test-and-archive.txt)

---

## Commit 3 — `ci: post failure tiap stage dan notifikasi Discord (URL di Jenkins Credentials)`
- **File diubah:** `Jenkinsfile`
- **Ringkasan perubahan:**
  - Menambahkan helper `notifyDiscord(statusLabel, stageName, details)` yang membaca URL webhook dari Jenkins Credentials (`credentialsId: 'discord-webhook-url'`, tipe `Secret text`), tanpa menaruh URL secret di source code.
  - Menambahkan blok `post { failure { ... } }` di setiap stage (`Checkout`, `Build`, `Unit Test`, `Archive`).
  - Menambahkan blok `post` level pipeline (`success`, `failure`, `aborted`) untuk mengirim notifikasi status akhir ke Discord.
- **Bukti terminal:** [`docs/evidence/jenkins/03-post-failure-discord.txt`](03-post-failure-discord.txt)

---

## Commit 4 — `ci: approval manual production dan rollback (memanggil ansible/deploy.yml)`
- **File diubah:** `Jenkinsfile`
- **Ringkasan perubahan:**
  - Menambahkan stage `Deploy Staging` dan `Health Check` (3x percobaan dengan jeda 30 detik).
  - Menambahkan stage `Approval Manual Production` menggunakan Jenkins `input` dengan batas waktu 15 menit.
  - Menambahkan stage `Deploy Production` dengan fallback **rollback otomatis** memanggil `ansible/deploy.yml` (`--tags rollback` + `--vault-password-file` dari Jenkins Credentials `ansible-vault-password`) dan mengirim notifikasi Discord jika deploy gagal.
  - **Status pengujian deploy:** **BELUM TERUJI** karena file `ansible/deploy.yml` dan inventory Ansible baru akan dibuat pada tahap berikutnya; `Jenkinsfile` secara eksplisit memeriksa keberadaan `ansible/deploy.yml` dan gagal bila belum tersedia (tidak dibuat seolah berhasil).
- **Bukti terminal:** [`docs/evidence/jenkins/04-approval-deploy-rollback.txt`](04-approval-deploy-rollback.txt)

---

## Commit 5 — `docs: setup Jenkins dan GitHub webhook`
- **File dibuat/dimasukkan:** `docs/jenkins-setup.md` dan seluruh folder bukti `docs/evidence/jenkins/`
- **Ringkasan perubahan:**
  - Membuat `docs/jenkins-setup.md` berisi panduan lengkap setup container Jenkins di `127.0.0.1:8082`, instalasi plugin (`NodeJS`, `Pipeline: Stage View`, `GitHub`), tool `NodeJS-20`, Jenkins Credentials (`discord-webhook-url`, `ansible-vault-password`), konfigurasi Pipeline job, serta integrasi GitHub Webhook (`/github-webhook/`).
  - Menegaskan status stage `Deploy Staging`, `Deploy Production`, dan rollback yang belum teruji karena `ansible/deploy.yml` belum dibuat.
  - Memindai `docs/jenkins-setup.md` dan `docs/evidence/jenkins/` dengan `gitleaks` sebelum menyertakannya di Commit 5.
- **Bukti terminal:**
  - [`docs/evidence/jenkins/05-jenkins-docs-and-test.txt`](05-jenkins-docs-and-test.txt)
  - [`docs/evidence/jenkins/05-gitleaks-evidence.txt`](05-gitleaks-evidence.txt)

---

## Daftar Screenshot Manual yang Perlu Diambil (Bagian `jenkins`)
Simpan ke folder `docs/evidence/jenkins/` dengan nama berikut:
1. `06-jenkins-dashboard.png` — Dashboard Jenkins (`http://127.0.0.1:8082`).
2. `07-stage-view-green.png` — Stage View hijau (`Checkout`, `Build`, `Unit Test`, `Archive`).
3. `08-stage-failure-example.png` — Contoh stage gagal & eksekusi `post { failure }`.
4. `09-discord-notification.png` — Notifikasi Discord yang terkirim dari Jenkins.
5. `10-manual-approval.png` — Dialog approval manual untuk deploy Production.
6. `11-github-webhook-delivery.png` — Halaman Recent Deliveries GitHub Webhook (`200 OK`).

---

## Perbaikan (`feature/jenkins-fix`) — `ci: lewati stage deploy jika belum ada playbook dan perbaiki payload Discord`
- **File diubah:** `Jenkinsfile`, `docs/evidence/jenkins/LANGKAH.md`
- **Ringkasan perbaikan:**
  1. Menambahkan kondisi `when { expression { fileExists(env.ANSIBLE_PLAYBOOK) ... } }` pada stage `Deploy Staging`, `Health Check`, `Approval Manual Production`, dan `Deploy Production` agar dilewati dengan pesan log `[SKIP - BELUM TERUJI]` saat `ansible/deploy.yml` belum ada (tidak dibuat seolah deploy berhasil), serta memperbarui `post { success }` untuk melaporkan status `(DEPLOY BELUM TERUJI)`.
  2. Memperbaiki fungsi `notifyDiscord`: menghilangkan `printf` yang sebelumnya mengubah `\n` menjadi literal newline tidak valid di JSON (penyebab HTTP 400 Discord), serta meng-escape `\`, `"`, `\r`, `\n`, dan `\t` dengan benar menjadi `\\n` dsb. sebelum dikirim via `DISCORD_PAYLOAD`.
- **Bukti terminal:** [`docs/evidence/jenkins/06-jenkins-fix-verify.txt`](06-jenkins-fix-verify.txt)
