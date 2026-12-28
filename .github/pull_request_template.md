## Ringkasan Perubahan
Jelaskan secara singkat apa yang diubah dan mengapa perubahan ini diperlukan.

## Jenis Perubahan
- [ ] `feat`: Fitur baru
- [ ] `fix`: Perbaikan bug
- [ ] `test`: Penambahan/pembaruan unit test
- [ ] `docs`: Dokumentasi
- [ ] `build`: Docker / konfigurasi build
- [ ] `ci`: Pipeline CI/CD / security scan
- [ ] `chore`: Pemeliharaan proyek

## Checklist DevSecOps & GitFlow
- [ ] Branch ini dibuat dari `develop` terbaru (bukan push langsung ke `main`/`develop`).
- [ ] Pesan commit mengikuti konvensi [CONTRIBUTING.md](../CONTRIBUTING.md) tanpa squash/force push.
- [ ] Seluruh unit test lulus (`npm test`) dengan coverage >= 70%.
- [ ] Tidak ada file `.env`, password, token, key, atau secret lain yang ikut ter-commit.
- [ ] Kerentanan sengaja untuk lab (`docs/VULNERABILITIES.md`) tetap terjaga dan port lokal hanya bind ke `127.0.0.1`.
- [ ] Bukti eksekusi / screenshot telah didokumentasikan di `docs/evidence/`.

## Bukti Pengujian
Lampirkan ringkasan hasil test atau tautan ke folder `docs/evidence/` terkait.
