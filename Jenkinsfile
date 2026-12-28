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

        // Placeholder untuk integrasi SonarQube + Quality Gate pada tahap berikutnya:
        // stage('SonarQube Analysis') { ... }
        // stage('Quality Gate') { ... }
    }
}
