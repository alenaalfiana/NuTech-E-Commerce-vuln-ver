#!/usr/bin/env bash
set -euo pipefail

IMAGE_NAME="${1:-nutech-digital:latest}"
REPORT_DIR="${REPORT_DIR:-reports/trivy}"
TIMESTAMP="$(date +%Y%m%d-%H%M%S)"
TABLE_REPORT="${REPORT_DIR}/trivy-report-${TIMESTAMP}.txt"
JSON_REPORT="${REPORT_DIR}/trivy-report-${TIMESTAMP}.json"

mkdir -p "${REPORT_DIR}"

echo "[trivy-scan] Memindai image: ${IMAGE_NAME}"

# Simpan laporan lengkap (semua severity) dalam format tabel dan JSON
trivy image --no-progress --format table --output "${TABLE_REPORT}" "${IMAGE_NAME}"
trivy image --no-progress --format json --output "${JSON_REPORT}" "${IMAGE_NAME}"

cat "${TABLE_REPORT}"
echo "[trivy-scan] Laporan tersimpan di ${TABLE_REPORT} dan ${JSON_REPORT}"

# Gagal jika ditemukan kerentanan tingkat CRITICAL
echo "[trivy-scan] Memeriksa kerentanan CRITICAL..."
trivy image --no-progress --exit-code 1 --severity CRITICAL "${IMAGE_NAME}"

echo "[trivy-scan] Selesai: tidak ditemukan kerentanan CRITICAL."
