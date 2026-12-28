# Catatan Langkah & Bukti — Bagian `docker` (`feature/docker`)

Branch dasar: `develop`  
Branch kerja: `feature/docker`

---

## Commit 1 — `build: Dockerfile multi-stage (bundle dengan esbuild, sertakan views dan public), base alpine, HEALTHCHECK ke /health`
- **File diubah/dibuat:** `Dockerfile`, `package.json`, `package-lock.json`, `src/app.js`
- **Ringkasan perubahan:**
  - Menambahkan `esbuild` dan skrip `build` di `package.json` untuk mem-bundle `src/server.js` ke `dist/server.js`.
  - Mendaftarkan `app.engine('ejs', ejs.__express)` di `src/app.js` agar EJS ikut ter-bundle oleh `esbuild` dan bekerja tanpa `node_modules` di image produksi.
  - Membuat `Dockerfile` multi-stage berbasis `node:20-alpine` (stage `builder` dan `production`), menyalin `dist/`, `views/`, `public/`, `package.json`, set `HOST=0.0.0.0`, dan `HEALTHCHECK` ke `http://127.0.0.1:3000/health`.
- **Bukti terminal:** [`docs/evidence/docker/01-dockerfile-build-test.txt`](01-dockerfile-build-test.txt)

---

## Commit 2 — `build: .dockerignore dan user non-root`
- **File dibuat/diubah:** `.dockerignore`, `Dockerfile`
- **Ringkasan perubahan:**
  - Menambahkan `.dockerignore` agar `.env`, `node_modules`, `.git`, `coverage`, `docs`, `tests`, `*.key`, dan `*.pem` tidak masuk ke Docker build context.
  - Menambahkan grup `appgroup` dan user non-root `appuser` pada stage `production` di `Dockerfile`, mengatur `--chown=appuser:appgroup`, dan menjalankan proses sebagai `USER appuser`.
- **Bukti terminal:** [`docs/evidence/docker/02-nonroot-dockerignore.txt`](02-nonroot-dockerignore.txt)

---

## Commit 3 — `build: docker-compose.yml untuk app, db, prometheus`
- **File dibuat:** `docker-compose.yml`, `monitoring/prometheus/prometheus.yml`
- **Ringkasan perubahan:**
  - Mendefinisikan stack `db` (`postgres:16-alpine`), `app` (`nutech-digital:latest`, `HOST=0.0.0.0`), dan `prometheus` (`prom/prometheus:v2.55.1`).
  - Seluruh service menggunakan `restart: unless-stopped`, `healthcheck`, named network (`nutech-network`), named volumes (`nutech-pgdata`, `nutech-prom-data`), dan port bind ke `127.0.0.1` (`${DB_EXTERNAL_PORT:-5433}`, `${APP_EXTERNAL_PORT:-3001}`, `${PROM_EXTERNAL_PORT:-9091}` agar tidak bentrok dengan service lokal/lab lain).
  - Konfigurasi Prometheus melakukan scrape ke `prometheus` (`localhost:9090`) dan `nutech-app` (`app:3000/metrics`).
- **Bukti terminal:** [`docs/evidence/docker/03-compose-up-ps.txt`](03-compose-up-ps.txt)

---

## Commit 4 — `build: nginx + nginx.conf (log memuat request_time)`
- **File dibuat/diubah:** `nginx/nginx.conf`, `docker-compose.yml`
- **Ringkasan perubahan:**
  - Menambahkan `nginx/nginx.conf` sebagai reverse proxy ke `app:3000` dengan `log_format nutech_access` yang mencatat `rt=$request_time` dan `urt="$upstream_response_time"`.
  - Menyediakan endpoint `/nginx_health` untuk healthcheck dan `/stub_status` untuk exporter Nginx.
  - Menambahkan service `nginx` (`nginx:1.27-alpine`) di `docker-compose.yml` dengan healthcheck, `restart: unless-stopped`, named network `nutech-network`, named volume `nutech-nginx-logs`, serta binding ke `127.0.0.1:${NGINX_EXTERNAL_PORT:-8080}:80`.
- **Bukti terminal:** [`docs/evidence/docker/04-nginx-compose-logs.txt`](04-nginx-compose-logs.txt)

---

## Commit 5 — `ci: scripts/trivy-scan.sh, simpan laporan, gagal jika ada CRITICAL`
- **File dibuat/diubah:** `scripts/trivy-scan.sh`, `.gitignore`, dan folder bukti `docs/evidence/docker/`
- **Ringkasan perubahan:**
  - Membuat skrip `scripts/trivy-scan.sh` untuk memindai image Docker (`nutech-digital:latest`), menyimpan laporan format tabel dan JSON ke `reports/trivy/`, serta keluar dengan kode `1` apabila ditemukan kerentanan tingkat `CRITICAL`.
  - Menambahkan `reports/` ke `.gitignore` agar laporan scan sementara tidak ikut ter-commit sembarangan.
  - Menyimpan hasil scan Trivy, perbandingan ukuran image `builder` vs `production`, dan pemindaian `gitleaks` ke `docs/evidence/docker/`.
- **Bukti terminal:**
  - [`docs/evidence/docker/01-docker-build.txt`](01-docker-build.txt)
  - [`docs/evidence/docker/05-image-sizes.txt`](05-image-sizes.txt)
  - [`docs/evidence/docker/05-trivy-scan.txt`](05-trivy-scan.txt)
  - [`docs/evidence/docker/05-gitleaks-evidence.txt`](05-gitleaks-evidence.txt)

---

## Daftar Screenshot Manual yang Perlu Diambil (Bagian `docker`)
Simpan ke folder `docs/evidence/docker/` dengan nama berikut:
1. `06-docker-build-sizes.png` — Screenshot terminal `docker build` dan `docker images` (perbandingan ukuran `nutech-digital:builder` vs `nutech-digital:latest`).
2. `07-docker-compose-ps.png` — Screenshot terminal `docker compose ps` (semua container berstatus `healthy`).
3. `08-app-via-nginx.png` — Screenshot browser membuka aplikasi melalui Nginx di `http://127.0.0.1:8080/products`.
4. `09-prometheus-targets.png` — Screenshot halaman Prometheus Targets (`http://127.0.0.1:9091/targets`) yang menunjukkan target `nutech-app` berstatus `UP`.
5. `10-trivy-scan.png` — Screenshot hasil eksekusi `scripts/trivy-scan.sh` / `trivy image`.
