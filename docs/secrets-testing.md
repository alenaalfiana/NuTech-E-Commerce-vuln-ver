# Uji Secrets Management

Penanggung jawab: Syifa Sakinah Sofyan (0110225039)

## Komponen
- `.gitleaks.toml`: aturan bawaan GitLeaks dan aturan `nutech-env-secret`.
- `.githooks/pre-commit`: memeriksa file yang akan di-commit.
- Stage `GitLeaks` di `Jenkinsfile`: memeriksa riwayat Git.
- `ansible/group_vars/all/vault.yml`: data dummy terenkripsi Ansible Vault.
- Jenkins Credentials `ansible-vault-password`: kunci Vault (tidak ada di repo).

## Mengaktifkan hook
    git config core.hooksPath .githooks

## Uji dengan secret palsu
1. Buat file sementara berisi password database palsu.
2. Jalankan `git add`, lalu `git commit`.
3. Hasil: commit ditolak, 1 temuan dengan aturan `nutech-env-secret`, nilai disamarkan.
4. File sementara di-unstage lalu dihapus, tidak pernah di-commit.

![Commit ditolak](evidence/secrets/02c-commit-ditolak.png)

## Belum diuji
- Stage GitLeaks belum dijalankan di Jenkins.
- Deploy dengan Vault belum dijalankan karena `ansible/deploy.yml` belum tersedia.
