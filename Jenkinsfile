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
