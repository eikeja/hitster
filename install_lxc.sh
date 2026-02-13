#!/bin/bash

# Abbrechen bei Fehlern
set -e

echo "=== Hitster Installer für LXC ==="

# 1. System aktualisieren & Basics installieren
echo "[1/6] Aktualisiere System..."
apt-get update && apt-get upgrade -y
apt-get install -y curl git nginx gnupg2

# 2. Node.js installieren (LTS Version)
echo "[2/6] Installiere Node.js..."
if ! command -v node &> /dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
    apt-get install -y nodejs
else
    echo "Node.js ist bereits installiert."
fi

# 3. Projekt Verzeichnis erstellen
PROJECT_DIR="/opt/hitster"
echo "[3/6] Erstelle Projektverzeichnis $PROJECT_DIR..."
mkdir -p "$PROJECT_DIR"

# Hinweis: Wir gehen davon aus, dass die Dateien hier her kopiert werden oder schon da sind.
# Wenn nicht, könnte man hier git clone machen.
# Für dieses Skript gehen wir davon aus, dass es IM Projektordner ausgeführt wird oder die Daten kopiert werden.

# 4. Abhängigkeiten installieren & Build
echo "[4/6] Installiere Abhängigkeiten & Build..."

# Backend
if [ -d "$PROJECT_DIR/server" ]; then
    echo "Setup Server..."
    cd "$PROJECT_DIR/server"
    npm install
else
    echo "WARNUNG: '$PROJECT_DIR/server' nicht gefunden. Bitte Projektdateien nach $PROJECT_DIR kopieren!"
fi

# Frontend
if [ -d "$PROJECT_DIR/client" ]; then
    echo "Setup Client..."
    cd "$PROJECT_DIR/client"
    npm install
    
    # Environment Variable für Build setzen
    # Wir nehmen an, dass die API unter der gleichen Domain unter /api erreichbar ist
    export VITE_API_URL="/api" 
    npm run build
else
    echo "WARNUNG: '$PROJECT_DIR/client' nicht gefunden."
fi

# 5. PM2 Setup für Backend
echo "[5/6] Konfiguriere PM2..."
npm install -g pm2
cd "$PROJECT_DIR/server"
# Prüfen ob Prozess schon läuft
if pm2 list | grep -q "hitster-server"; then
    pm2 restart hitster-server
else
    pm2 start server.js --name "hitster-server"
    pm2 save
    pm2 startup | tail -n 1 | bash # Startup Skript generieren & ausführen
fi

# 6. Nginx Konfiguration
echo "[6/6] Konfiguriere Nginx..."
cat > /etc/nginx/sites-available/hitster <<EOF
server {
    listen 80;
    server_name _; # Lauscht auf alle Hostnames (IP)

    root $PROJECT_DIR/client/dist;
    index index.html;

    # Frontend (SPA Support)
    location / {
        try_files \$uri \$uri/ /index.html;
    }

    # Backend API Proxy
    location /api/ {
        proxy_pass http://localhost:3000/api/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_cache_bypass \$http_upgrade;
    }
}
EOF

# Aktivieren
ln -sf /etc/nginx/sites-available/hitster /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl restart nginx

echo "=== Installation abgeschlossen! ==="
echo "Backend läuft auf Port 3000 (intern)."
echo "Webserver erreichbar unter http://<DEINE-LXC-IP>/"
echo "WICHTIG: Vergiss nicht die .env Datei im server/ Ordner anzulegen!"
