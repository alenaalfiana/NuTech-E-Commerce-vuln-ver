def notifyDiscord(String statusLabel, String stageName, String details) {
    try {
        withCredentials([string(credentialsId: 'discord-webhook-url', variable: 'DISCORD_WEBHOOK_URL')]) {
            withEnv([
                "NOTIFY_STATUS=${statusLabel}",
                "NOTIFY_STAGE=${stageName}",
                "NOTIFY_DETAILS=${details}"
            ]) {
                sh '''
                    PAYLOAD=$(printf '{"content":"**[NuTech Digital CI/CD]** %s | Job: `%s` #%s | Branch: `%s` | Stage: `%s`\\n%s\\nLog: %s"}' \
                      "$NOTIFY_STATUS" "$JOB_NAME" "$BUILD_NUMBER" "${BRANCH_NAME:-${GIT_BRANCH:-unknown}}" "$NOTIFY_STAGE" "$NOTIFY_DETAILS" "$BUILD_URL")
                    curl -fsS -H "Content-Type: application/json" -d "$PAYLOAD" "$DISCORD_WEBHOOK_URL"
                '''
            }
        }
    } catch (Exception e) {
        echo "[warn] Notifikasi Discord tidak terkirim (${e.getMessage()})"
    }
}

pipeline {
    agent any

    tools {
        nodejs 'NodeJS-20'
    }

    options {
        timestamps()
        disableConcurrentBuilds()
    }

    environment {
        APP_NAME = 'nutech-digital'
        STAGING_URL = 'http://127.0.0.1:8080/health'
        PROD_URL = 'http://127.0.0.1:8080/health'
        ANSIBLE_PLAYBOOK = 'ansible/deploy.yml'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
                sh 'git log -1 --oneline'
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Checkout', 'Gagal mengambil kode dari repository.')
                    }
                }
            }
        }

        stage('Build') {
            steps {
                sh 'node -v && npm -v'
                sh 'npm ci'
                sh 'npm run build'
                sh 'ls -lh dist/server.js'
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Build', 'Gagal melakukan npm ci atau bundling esbuild.')
                    }
                }
            }
        }

        stage('Unit Test') {
            steps {
                // Memakai coverageThreshold 70% di package.json (gagal jika < 70%)
                sh 'npm run test:ci'
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Unit Test', 'Unit test gagal atau coverage di bawah 70%.')
                    }
                }
            }
        }

        // Placeholder untuk integrasi SonarQube + Quality Gate pada tahap berikutnya:
        // stage('SonarQube Analysis') { ... }
        // stage('Quality Gate') { ... }

        stage('Archive') {
            steps {
                archiveArtifacts artifacts: 'dist/server.js,views/**,public/**,package.json,package-lock.json,coverage/**', fingerprint: true
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Archive', 'Gagal mengarsipkan artefak hasil build dan coverage.')
                    }
                }
            }
        }

        // CATATAN: Stage deploy & rollback berikut BELUM TERUJI karena ansible/deploy.yml
        // baru akan dibuat pada tahap Ansible. Pipeline sengaja mengecek keberadaan playbook
        // dan gagal jika file belum ada (tidak dipalsukan seolah berhasil).
        stage('Deploy Staging') {
            steps {
                sh '''
                    if [ ! -f "$ANSIBLE_PLAYBOOK" ]; then
                        echo "[ERROR] $ANSIBLE_PLAYBOOK belum tersedia (tahap Ansible belum dibuat)."
                        exit 1
                    fi
                    ansible-playbook -i ansible/inventory/staging.ini "$ANSIBLE_PLAYBOOK" \
                      --extra-vars "app_version=${BUILD_NUMBER} deploy_env=staging"
                '''
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Deploy Staging', 'Deploy ke Staging gagal atau ansible/deploy.yml belum tersedia (belum teruji).')
                    }
                }
            }
        }

        stage('Health Check') {
            steps {
                sh '''
                    echo "[healthcheck] Memeriksa $STAGING_URL (3x percobaan, jeda 30 detik)..."
                    for i in 1 2 3; do
                        echo "Percobaan ke-$i..."
                        if curl -fsS "$STAGING_URL"; then
                            echo "[healthcheck] Staging sehat."
                            exit 0
                        fi
                        if [ "$i" -lt 3 ]; then
                            sleep 30
                        fi
                    done
                    echo "[healthcheck] Gagal setelah 3x percobaan."
                    exit 1
                '''
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Health Check', 'Health Check Staging gagal setelah 3x percobaan (jeda 30 detik).')
                    }
                }
            }
        }

        stage('Approval Manual Production') {
            steps {
                timeout(time: 15, unit: 'MINUTES') {
                    input message: 'Setujui deploy ke Production?',
                          ok: 'Deploy ke Production',
                          submitterParameter: 'APPROVED_BY'
                }
                echo "Deploy Production disetujui oleh: ${env.APPROVED_BY ?: 'operator'}"
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Approval Manual Production', 'Approval deploy ke Production ditolak atau timeout.')
                    }
                }
            }
        }

        stage('Deploy Production') {
            steps {
                script {
                    try {
                        withCredentials([file(credentialsId: 'ansible-vault-password', variable: 'VAULT_PASS_FILE')]) {
                            sh '''
                                if [ ! -f "$ANSIBLE_PLAYBOOK" ]; then
                                    echo "[ERROR] $ANSIBLE_PLAYBOOK belum tersedia (tahap Ansible belum dibuat)."
                                    exit 1
                                fi
                                ansible-playbook -i ansible/inventory/production.ini "$ANSIBLE_PLAYBOOK" \
                                  --vault-password-file "$VAULT_PASS_FILE" \
                                  --extra-vars "app_version=${BUILD_NUMBER} deploy_env=production"
                            '''
                        }
                    } catch (Exception deployErr) {
                        echo "[ROLLBACK] Deploy Production gagal (${deployErr.getMessage()}), menjalankan rollback otomatis (BELUM TERUJI)..."
                        notifyDiscord('ROLLBACK', 'Deploy Production', 'Deploy Production gagal, memicu rollback otomatis.')
                        withCredentials([file(credentialsId: 'ansible-vault-password', variable: 'VAULT_PASS_FILE')]) {
                            sh '''
                                if [ ! -f "$ANSIBLE_PLAYBOOK" ]; then
                                    echo "[ERROR] Rollback tidak dapat dijalankan: $ANSIBLE_PLAYBOOK belum tersedia."
                                    exit 1
                                fi
                                ansible-playbook -i ansible/inventory/production.ini "$ANSIBLE_PLAYBOOK" \
                                  --vault-password-file "$VAULT_PASS_FILE" \
                                  --tags rollback \
                                  --extra-vars "rollback=true deploy_env=production"
                            '''
                        }
                        throw deployErr
                    }
                }
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Deploy Production', 'Deploy ke Production gagal (tahap Ansible belum dibuat / belum teruji).')
                    }
                }
            }
        }
    }

    post {
        success {
            script {
                notifyDiscord('SUCCESS', 'Pipeline Complete', 'Seluruh stage pipeline berhasil dijalankan.')
            }
        }
        failure {
            script {
                notifyDiscord('FAILED', 'Pipeline', 'Pipeline berhenti karena ada stage yang gagal.')
            }
        }
        aborted {
            script {
                notifyDiscord('ABORTED', 'Pipeline', 'Pipeline dibatalkan sebelum selesai.')
            }
        }
    }
}
