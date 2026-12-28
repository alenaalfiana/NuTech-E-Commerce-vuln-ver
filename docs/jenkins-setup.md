# Panduan Setup Jenkins & GitHub Webhook — NuTech Digital

Dokumen ini menjelaskan cara menjalankan server Jenkins lokal menggunakan Docker pada `127.0.0.1:8082`, mengonfigurasi plugin, tools, credentials, job pipeline, serta menghubungkan GitHub Webhook ke pipeline `Jenkinsfile` proyek **NuTech Digital**.

> **Catatan Keamanan:**
> - Port Jenkins hanya di-bind ke `127.0.0.1:8082` (web UI) dan `127.0.0.1:50000` (agent).
> - Jangan pernah menyimpan password admin, token GitHub, URL Discord Webhook, atau password Ansible Vault di dalam repositori; simpan seluruhnya di **Jenkins Credentials**.

---

## 1. Menjalankan Container Jenkins Lokal

Jalankan container Jenkins berbasis `jenkins/jenkins:lts-jdk17` dengan named volume `nutech-jenkins-home` dan bind port ke `127.0.0.1:8082`:

```bash
docker run -d \
  --name nutech-jenkins \
  --restart unless-stopped \
  -p 127.0.0.1:8082:8080 \
  -p 127.0.0.1:50000:50000 \
  -v nutech-jenkins-home:/var/jenkins_home \
  -v /var/run/docker.sock:/var/run/docker.sock \
  jenkins/jenkins:lts-jdk17
```

Ambil password unlock awal (jangan di-commit ke Git):

```bash
docker exec nutech-jenkins cat /var/jenkins_home/secrets/initialAdminPassword
```

Buka `http://127.0.0.1:8082`, masukkan password tersebut, pilih **Install suggested plugins**, lalu buat akun admin lokal.

---

## 2. Instalasi Plugin & Konfigurasi Tool

### A. Plugin yang Diperlukan
Masuk ke **Manage Jenkins → Plugins → Available plugins** dan pastikan plugin berikut terpasang:
1. **NodeJS** — menyediakan runtime Node.js 20 (`npm ci`, `npm run build`, `npm run test:ci`).
2. **Pipeline: Stage View** — menampilkan visualisasi stage pipeline (hijau/merah/approval).
3. **GitHub** — mendukung trigger build otomatis melalui GitHub Webhook.
4. **Credentials Binding** — dibutuhkan oleh blok `withCredentials` (umumnya sudah termasuk di *suggested plugins*).

### B. Konfigurasi NodeJS Tool
Masuk ke **Manage Jenkins → Tools → NodeJS installations → Add NodeJS**:
- **Name:** `NodeJS-20` *(harus persis sama dengan `tools { nodejs 'NodeJS-20' }` di [`Jenkinsfile`](../Jenkinsfile))*
- Centang **Install automatically** → pilih **NodeJS 20.x** → **Save**.

---

## 3. Pengaturan Jenkins Credentials

Masuk ke **Manage Jenkins → Credentials → System → Global credentials (unrestricted) → Add Credentials**:

| ID Credential | Jenis (`Kind`) | Isi / Fungsi |
|---------------|----------------|--------------|
| `discord-webhook-url` | **Secret text** | URL Discord Webhook tujuan notifikasi status stage & pipeline (`notifyDiscord`). |
| `ansible-vault-password` | **Secret file** | File teks berisi passphrase Ansible Vault untuk stage `Deploy Production` & rollback (tahap Ansible). |
| `github-token` *(opsional)* | **Username with password** | Username GitHub + Personal Access Token (hanya jika repositori bersifat private). |

---

## 4. Membuat Job Pipeline di Jenkins

1. Klik **New Item** → masukkan nama `nutech-digital-pipeline` → pilih **Pipeline** → **OK**.
2. Pada bagian **Triggers**, centang **GitHub hook trigger for GITScm polling**.
3. Pada bagian **Pipeline**:
   - **Definition:** `Pipeline script from SCM`
   - **SCM:** `Git`
   - **Repository URL:** `https://github.com/alenaalfiana/NuTech-E-Commerce-vuln-ver.git`
   - **Branch Specifier:** `*/develop` *(atau `*/feature/jenkins` saat menguji branch ini)*
   - **Script Path:** `Jenkinsfile`
4. Klik **Save**, lalu klik **Build Now** untuk menjalankan build pertama.

### Catatan Status Stage pada `Jenkinsfile`
- **Teruji / Aktif sekarang:** `Checkout`, `Build`, `Unit Test` (coverage threshold ≥ 70%), `Archive`, `post { failure }` tiap stage, notifikasi Discord, dan `Approval Manual Production` (`input`).
- **Placeholder tahap berikutnya:** `SonarQube Analysis` & `Quality Gate` disiapkan dalam komentar setelah `Unit Test`.
- **Belum teruji:** `Deploy Staging`, `Deploy Production`, dan mekanisme rollback otomatis memanggil `ansible/deploy.yml`. Karena file `ansible/deploy.yml` baru dibuat pada tahap Ansible berikutnya, `Jenkinsfile` secara eksplisit memeriksa keberadaan file tersebut dan akan gagal jika belum tersedia (tidak dibuat seolah berhasil).

---

## 5. Setup GitHub Webhook

Agar GitHub dapat mengirim event `push` ke Jenkins lokal (`127.0.0.1:8082`):

1. Karena `127.0.0.1:8082` hanya dapat diakses dari mesin lokal, gunakan tunnel sementara (misalnya `ngrok http 127.0.0.1:8082` atau Cloudflare Tunnel) saat menguji webhook dari GitHub.
2. Buka repositori GitHub: **Settings → Webhooks → Add webhook**:
   - **Payload URL:** `https://<domain-tunnel-sementara>/github-webhook/` *(akhiri dengan `/github-webhook/`)*
   - **Content type:** `application/json`
   - **Which events would you like to trigger this webhook?:** pilih **Just the `push` event** (atau tambah `Pull requests` sesuai kebutuhan).
   - Pastikan **Active** dicentang → **Add webhook**.
3. Lakukan push commit uji atau klik **Redeliver** pada tab **Recent Deliveries** di GitHub Webhook untuk memastikan status respons **`200 OK`**.

---

## 6. Daftar Screenshot Bukti (`docs/evidence/jenkins/`)

Simpan screenshot berikut setelah menjalankan pipeline di Jenkins lokal:
1. `06-jenkins-dashboard.png` — Dashboard Jenkins (`http://127.0.0.1:8082`) dan daftar job.
2. `07-stage-view-green.png` — Stage View hijau untuk stage `Checkout`, `Build`, `Unit Test`, dan `Archive`.
3. `08-stage-failure-example.png` — Contoh stage gagal (misal coverage < 70% atau `Deploy Staging` saat `ansible/deploy.yml` belum ada) beserta log `post { failure }`.
4. `09-discord-notification.png` — Notifikasi pesan yang masuk ke channel Discord dari Jenkins.
5. `10-manual-approval.png` — Tampilan prompt *Approval Manual Production* (`Proceed` / `Abort`).
6. `11-github-webhook-delivery.png` — Halaman **Recent Deliveries** GitHub Webhook dengan status `200`.
