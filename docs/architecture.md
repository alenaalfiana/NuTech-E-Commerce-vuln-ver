# Arsitektur Sistem — NuTech Digital

Dokumen ini menjelaskan arsitektur aplikasi **NuTech Digital** (toko online sederhana berbasis Node.js + Express + EJS + PostgreSQL untuk latihan DevSecOps lokal/staging) beserta alur request, struktur modul, dan rencana integrasi DevSecOps bertahap.

> **Catatan Lingkungan:** Seluruh layanan dijalankan secara lokal/staging menggunakan data dummy dan hanya di-bind ke `127.0.0.1`.

---

## 1. Arsitektur Aplikasi & Alur Request (Aktif Saat Ini)

```mermaid
flowchart LR
    User["Pengguna / Penguji Lokal<br/>Browser / curl (127.0.0.1)"] -->|"HTTP :3000"| Express["Express App (src/app.js)<br/>EJS + express-session"]

    subgraph Middleware["Layer Middleware"]
        MetricsMW["metricsMiddleware<br/>(prom-client)"]
        AuthMW["requireAuth / requireAdmin<br/>(src/middleware/auth.js)"]
        ErrMW["notFoundHandler & errorHandler<br/>(src/middleware/errorHandler.js)"]
    end

    Express --> MetricsMW
    MetricsMW --> AuthMW

    subgraph Routes["Layer Routing (src/routes/)"]
        RAuth["auth.js<br/>/login, /register, /logout"]
        RProd["products.js<br/>/, /products, /products/:id, /reviews"]
        RCart["cart.js<br/>/cart, /cart/*, /checkout"]
        ROrders["orders.js<br/>/orders, /orders/:id"]
        RAdmin["admin.js<br/>/admin, /admin/*"]
        RSys["system.js<br/>/health, /metrics"]
    end

    AuthMW --> RAuth
    AuthMW --> RProd
    AuthMW --> RCart
    AuthMW --> ROrders
    AuthMW --> RAdmin
    MetricsMW --> RSys

    RAuth --> DB[("PostgreSQL<br/>127.0.0.1:5432<br/>nutech_digital")]
    RProd --> DB
    RCart --> DB
    ROrders --> DB
    RAdmin --> DB
    RSys -->|"SELECT 1 (/health)"| DB
```

### Penjelasan Komponen Utama
- **Entry Point (`src/server.js` & `src/app.js`):** Memuat konfigurasi environment dari `.env`, mengikat HTTP server ke `127.0.0.1:3000`, mengaktifkan rendering template EJS (`views/`), aset statis (`public/`), dan manajemen sesi in-memory (`express-session`).
- **Observabilitas (`src/config/metrics.js` & `src/routes/system.js`):**
  - `GET /health` menguji konektivitas ke PostgreSQL (`SELECT 1`) dan mengembalikan status `200 ok` atau `503 degraded`.
  - `GET /metrics` mengekspos metrik Prometheus (`http_requests_total`, `http_request_duration_seconds`, `nutech_active_connections`, serta metrik runtime `nutech_*`).
- **Lapisan Data (`src/config/db.js` & `db/`):** Mengelola `pg.Pool` menggunakan environment variable (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, atau `DATABASE_URL`) dengan skema `users`, `products`, `reviews`, `orders`, dan `order_items`.
- **Titik Kerentanan Sengaja:** Terletak pada query SQL concatenations (`auth.js`, `products.js`), rendering EJS unescaped `<%- %>` (`products.ejs`, `product-detail.ejs`), tidak adanya cek kepemilikan (`orders.js`), tidak adanya cek `role === 'admin'` (`auth.js`), hashing MD5 (`utils/crypto.js`), tanpa CSRF/rate-limit/security headers (`app.js`), stack trace terbuka (`errorHandler.js`), dan `lodash@4.17.15` (`package.json`). Rincian lengkap ada di [`VULNERABILITIES.md`](VULNERABILITIES.md).

---

## 2. Roadmap Arsitektur DevSecOps (Bertahap)

```mermaid
flowchart TD
    Dev["Developer / GitFlow<br/>(feature/* -> develop -> main)"] -->|"Push / PR + Webhook"| Jenkins["CI/CD: Jenkins<br/>(127.0.0.1:8081)"]

    subgraph CI["Pipeline CI/CD (Tahap 2-4)"]
        UnitTest["Unit Test Jest<br/>(Coverage >= 70%)"]
        Sonar["SonarQube + Quality Gate"]
        DockerBuild["Docker Multi-Stage<br/>(esbuild + Alpine + Trivy)"]
        AnsibleDeploy["Ansible Provision & Deploy<br/>(Staging -> Approval -> Prod)"]
        UnitTest --> Sonar --> DockerBuild --> AnsibleDeploy
    end

    Jenkins --> UnitTest

    subgraph Runtime["Runtime Stack Lokal/Staging (127.0.0.1)"]
        Nginx["Nginx Reverse Proxy<br/>(Access Log + request_time)"] --> App["Container NuTech App<br/>(HOST=0.0.0.0:3000)"]
        App --> Postgres[("PostgreSQL Container")]
    end

    AnsibleDeploy --> Runtime

    subgraph Observability["Monitoring & Logging (Tahap 5-6)"]
        Prom["Prometheus + Alertmanager<br/>+ Exporters + Grafana"]
        ELK["Filebeat + Logstash<br/>+ Elasticsearch + Kibana"]
    end

    Runtime -->|"/metrics & /nginx_status"| Prom
    Runtime -->|"Container & Nginx Logs"| ELK
```

---

## 3. Alur GitFlow & Pengendalian Mutu (SCM)

```mermaid
flowchart LR
    F["feature/*<br/>(Branch Kerja)"] -->|"Pull Request + Review CODEOWNERS<br/>+ Jest >= 70% + Gitleaks"| D["develop<br/>(Integrasi / Staging)"]
    D -->|"Pull Request + Approval"| M["main<br/>(Stabil / Rilis)"]
```
