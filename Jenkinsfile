def notifyDiscord(String statusLabel, String stageName, String details) {
    try {
        withCredentials([string(credentialsId: 'discord-webhook-url', variable: 'DISCORD_WEBHOOK_URL')]) {
            def branchName = env.BRANCH_NAME ?: env.GIT_BRANCH ?: 'unknown'
            def buildUrl = env.BUILD_URL ?: 'N/A'
            def rawText = "**[NuTech Digital CI/CD]** ${statusLabel} | Job: `${env.JOB_NAME}` #${env.BUILD_NUMBER} | Branch: `${branchName}` | Stage: `${stageName}`\n${details}\nLog: ${buildUrl}"
            def escapedText = rawText
                .replace('\\', '\\\\')
                .replace('"', '\\"')
                .replace('\r', '')
                .replace('\n', '\\n')
                .replace('\t', '\\t')
            def jsonPayload = "{\"content\":\"${escapedText}\"}"

            withEnv(["DISCORD_PAYLOAD=${jsonPayload}"]) {
                sh 'curl -fsS -H "Content-Type: application/json" -d "$DISCORD_PAYLOAD" "$DISCORD_WEBHOOK_URL"'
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

                stage('GitLeaks') {
            steps {
                sh '''
                    VER=8.30.1
                    DIR="$WORKSPACE_TMP/gitleaks"
                    mkdir -p "$DIR" reports
                    curl -fsSL "https://github.com/gitleaks/gitleaks/releases/download/v${VER}/gitleaks_${VER}_linux_x64.tar.gz" | tar -xz -C "$DIR" gitleaks
                    "$DIR/gitleaks" git . --config .gitleaks.toml --redact --report-format json --report-path reports/gitleaks.json
                '''
            }
            post {
                always {
                    archiveArtifacts artifacts: 'reports/gitleaks.json', allowEmptyArchive: true
                }
                failure {
                    script {
                        notifyDiscord('FAILED', 'GitLeaks', 'Ditemukan secret atau scan GitLeaks gagal.')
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

        stage('SonarQube Analysis') {
            steps {
                script {
                    def scannerHome = tool 'SonarScanner'

                    withSonarQubeEnv('sonarqube') {
                        sh "\"${scannerHome}/bin/sonar-scanner\""
                    }
                }
            }
            post {
                failure {
                    script {
                        notifyDiscord(
                            'FAILED',
                            'SonarQube Analysis',
                            'Analisis kode oleh SonarQube gagal.'
                        )
                    }
                }
            }
        }

        stage('Quality Gate') {
            steps {
                timeout(time: 5, unit: 'MINUTES') {
                    script {
                        def qg = waitForQualityGate()

                        if (qg.status != 'OK') {
                            error "Quality Gate gagal: ${qg.status}"
                        }
                    }
                }
            }
            post {
                failure {
                    script {
                        notifyDiscord(
                            'FAILED',
                            'Quality Gate',
                            'Quality Gate tidak memenuhi kriteria.'
                        )
                    }
                }
            }
        }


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
        // baru akan dibuat pada tahap Ansible. Jika ansible/deploy.yml belum ada,
        // keempat stage berikut dilewati (when) agar tidak dibuat seolah deploy berhasil.
        stage('Deploy Staging') {
            when {
                expression {
                    def exists = fileExists(env.ANSIBLE_PLAYBOOK)
                    if (!exists) {
                        echo "[SKIP - BELUM TERUJI] Deploy Staging dilewati karena ${env.ANSIBLE_PLAYBOOK} belum tersedia."
                    }
                    return exists
                }
            }
                       steps {
                withCredentials([file(credentialsId: 'ansible-vault-password', variable: 'VAULT_PASS_FILE')]) {
                    sh '''
                        ansible-playbook -i ansible/inventory/staging.ini "$ANSIBLE_PLAYBOOK" \
                          --vault-password-file "$VAULT_PASS_FILE" \
                          --extra-vars "app_version=${BUILD_NUMBER} deploy_env=staging"
                    '''
                }
            }
            post {
                failure {
                    script {
                        notifyDiscord('FAILED', 'Deploy Staging', 'Deploy ke Staging gagal.')
                    }
                }
            }
        }

        stage('Health Check') {
            when {
                expression {
                    def exists = fileExists(env.ANSIBLE_PLAYBOOK)
                    if (!exists) {
                        echo "[SKIP - BELUM TERUJI] Health Check Staging dilewati karena ${env.ANSIBLE_PLAYBOOK} belum tersedia."
                    }
                    return exists
                }
            }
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
            when {
                expression {
                    def exists = fileExists(env.ANSIBLE_PLAYBOOK)
                    if (!exists) {
                        echo "[SKIP - BELUM TERUJI] Approval Manual Production dilewati karena ${env.ANSIBLE_PLAYBOOK} belum tersedia."
                    }
                    return exists
                }
            }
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
            when {
                expression {
                    def exists = fileExists(env.ANSIBLE_PLAYBOOK)
                    if (!exists) {
                        echo "[SKIP - BELUM TERUJI] Deploy Production & Rollback dilewati karena ${env.ANSIBLE_PLAYBOOK} belum tersedia."
                    }
                    return exists
                }
            }
            steps {
                script {
                    try {
                        withCredentials([file(credentialsId: 'ansible-vault-password', variable: 'VAULT_PASS_FILE')]) {
                            sh '''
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
                        notifyDiscord('FAILED', 'Deploy Production', 'Deploy ke Production gagal.')
                    }
                }
            }
        }
    }

    post {
        success {
            script {
                if (!fileExists(env.ANSIBLE_PLAYBOOK)) {
                    echo "[INFO] ${env.ANSIBLE_PLAYBOOK} belum tersedia: stage Deploy Staging, Health Check, Approval, dan Deploy Production dilewati (BELUM TERUJI)."
                    notifyDiscord('SUCCESS (DEPLOY BELUM TERUJI)', 'Archive', 'Build, Unit Test, dan Archive berhasil. Stage Deploy/Health Check/Approval/Deploy Production dilewati karena ansible/deploy.yml belum ada (belum teruji).')
                } else {
                    notifyDiscord('SUCCESS', 'Pipeline Complete', 'Seluruh stage pipeline berhasil dijalankan.')
                }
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
