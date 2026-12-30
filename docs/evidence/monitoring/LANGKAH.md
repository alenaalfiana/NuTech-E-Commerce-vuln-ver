# Catatan Langkah & Bukti — Bagian Monitoring (`feature/monitoring`)

Branch dasar: `develop`  
Branch kerja: `feature/monitoring`  
Penanggung jawab: **Muhammad Faisal Rosyid** (`0110223311`)

---

## Commit 1 — `feat: scrape app, node-exporter, cAdvisor, Nginx`
- **File diubah:** `docker-compose.yml`, `monitoring/prometheus/prometheus.yml`
- **Ringkasan perubahan:**
  - Menambahkan service `node-exporter` (`prom/node-exporter:v1.8.2`), `cadvisor` (`gcr.io/cadvisor/cadvisor:v0.49.1`), dan `nginx-exporter` (`nginx/nginx-prometheus-exporter:1.4.0` ke `http://nginx:80/stub_status`) di `docker-compose.yml` lengkap dengan `healthcheck`, `restart: unless-stopped`, `nutech-network`, dan port binding `127.0.0.1`.
  - Memperbarui `monitoring/prometheus/prometheus.yml` untuk men-scrape `prometheus`, `nutech-app`, `node-exporter`, `cadvisor`, dan `nginx`.
- **Bukti:** [`01-scrape-targets.txt`](01-scrape-targets.txt)

---

## Commit 2 — `feat: 5 alert rule`
- **File dibuat/diubah:** `monitoring/prometheus/alert.rules.yml`, `monitoring/prometheus/prometheus.yml`, `docker-compose.yml`
- **Ringkasan perubahan:**
  - Membuat 5 alert rule wajib: `ServiceDown`, `HighCPUUsage`, `HighMemoryUsage`, `DiskSpaceCritical`, dan `HighHTTPErrorRate` (memakai label `status_code` sesuai `src/config/metrics.js`).
  - Memvalidasi aturan menggunakan `promtool check rules /etc/prometheus/alert.rules.yml` (`SUCCESS: 5 rules found`).
- **Bukti:** [`02-alert-rules.txt`](02-alert-rules.txt)

---

## Commit 3 — `feat: Alertmanager`
- **File dibuat/diubah:** `monitoring/alertmanager/alertmanager.yml`, `monitoring/prometheus/prometheus.yml`, `docker-compose.yml`
- **Ringkasan perubahan:**
  - Menambahkan service `alertmanager` (`prom/alertmanager:v0.27.0`) dengan `alertmanager_data` named volume dan healthcheck, serta menghubungkannya ke blok `alerting` di `prometheus.yml`.
  - Menguji konfigurasi dengan `amtool check-config` (`SUCCESS`) dan menguji pengiriman alert uji (`TestAlertVerification`) melalui API `/api/v2/alerts`.
- **Bukti:** [`03-alertmanager.txt`](03-alertmanager.txt)

---

## Commit 4 — `feat: provisioning datasource Grafana`
- **File dibuat/diubah:** `monitoring/grafana/provisioning/datasources/datasources.yml`, `monitoring/grafana/provisioning/dashboards/dashboards.yml`, `docker-compose.yml`, `.env.example`
- **Ringkasan perubahan:**
  - Menambahkan service `grafana` (`grafana/grafana:11.3.0`) di port `127.0.0.1:3002:3000` dengan `grafana_data` named volume, healthcheck, dan mount provisioning.
  - Mengonfigurasi auto-provisioning datasource `Prometheus` (`http://prometheus:9090`, default) dan dashboard provider folder `NuTech Digital`.
- **Bukti:** [`04-grafana-datasource.txt`](04-grafana-datasource.txt)

---

## Commit 5 — `feat: dashboard 8 panel`
- **File dibuat:** `monitoring/grafana/provisioning/dashboards/nutech-monitoring.json`, `docs/evidence/monitoring/`
- **Ringkasan perubahan:**
  - Membuat dashboard Grafana JSON dengan 8 panel wajib:
    1. Service Uptime / Availability (`up`)
    2. CPU Usage per Container
    3. Memory Usage per Container
    4. Disk I/O Throughput
    5. HTTP Request Rate per Detik
    6. HTTP Error Rate 4xx dan 5xx
    7. Response Time Persentil p50/p95/p99
    8. Active Connections (`nginx_connections_active` & `nutech_active_connections`)
- **Bukti:** [`05-grafana-dashboard.txt`](05-grafana-dashboard.txt)
