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
        }

        stage('Build') {
            steps {
                sh 'node -v && npm -v'
                sh 'npm ci'
                sh 'npm run build'
                sh 'ls -lh dist/server.js'
            }
        }

        stage('Unit Test') {
            steps {
                // Memakai coverageThreshold 70% di package.json (gagal jika < 70%)
                sh 'npm run test:ci'
            }
        }

        // Placeholder untuk integrasi SonarQube + Quality Gate pada tahap berikutnya:
        // stage('SonarQube Analysis') { ... }
        // stage('Quality Gate') { ... }

        stage('Archive') {
            steps {
                archiveArtifacts artifacts: 'dist/server.js,views/**,public/**,package.json,package-lock.json,coverage/**', fingerprint: true
            }
        }
    }
}
