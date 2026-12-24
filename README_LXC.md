# Hitster LXC Hosting Guide

Diese Anleitung beschreibt, wie du das Projekt auf einem LXC Container (Proxmox, LXD, etc.) zum Laufen bringst.

## 1. Container erstellen
Erstelle einen neuen Container mit folgenden Empfehlungen:
- **OS Template**: Debian 12 (empfohlen) oder Ubuntu 22.04/24.04
- **Disk**: 4 GB+
- **RAM**: 512 MB+ (1 GB empfohlen)
- **Netzwerk**: Statische IP oder DHCP

## 2. Dateien übertragen
Du hast zwei Möglichkeiten, die Dateien in den Container zu bekommen:

### Option A: Dateien vom lokalen Rechner kopieren (via SCP)
Führe diesen Befehl **auf deinem lokalen Rechner** aus (nicht im Container):

```bash
# Beispiel: Kopiere alles in den Ordner /opt/hitster im Container
# Ersetze <CONTAINER-IP> mit der IP deines Containers
scp -r ./client ./server ./install_lxc.sh root@<CONTAINER-IP>:/opt/hitster/
```

*Hinweis: Du musst ggf. erst den Ordner `/opt/hitster` im Container erstellen:*
`ssh root@<CONTAINER-IP> "mkdir -p /opt/hitster"`

### Option B: Git Clone (falls du ein Repo hast)
Im Container:
```bash
git clone <DEIN-REPO-URL> /opt/hitster
cd /opt/hitster
```

## 3. Installation ausführen
Verbinde dich via SSH mit dem Container oder öffne die Konsole:

```bash
ssh root@<CONTAINER-IP>
cd /opt/hitster
chmod +x install_lxc.sh
./install_lxc.sh
```

Das Skript wird automatisch:
1. Systemupdates durchführen
2. Node.js, Nginx, und PM2 installieren
3. Abhängigkeiten für Client und Server installieren
4. Das Frontend bauen
5. Den Server als Hintergrunddienst einrichten
6. Nginx als Webserver und Proxy konfigurieren

## 4. WICHTIG: Environment Variablen setzen
Das Installationsskript kann deine Spotify-Credentials nicht erraten. Du musst diese manuell hinterlegen.

Erstelle die `.env` Datei im Server-Verzeichnis:

```bash
nano /opt/hitster/server/.env
```

Füge folgenden Inhalt ein (ersetze mit deinen Daten):

```env
PORT=3000
SPOTIFY_CLIENT_ID=deine_client_id
SPOTIFY_CLIENT_SECRET=dein_client_secret
```

Speichere mit `Ctrl+O`, `Enter` und beende mit `Ctrl+X`.

Start den Server neu, damit die Änderungen wirksam werden:

```bash
pm2 restart hitster-server
```

## 5. HTTPS einrichten (nötig zum Scannen)
Browser geben die Kamera nur über HTTPS frei. Über `http://<CONTAINER-IP>/` kannst du Karten erstellen, aber **nicht scannen**.

Stelle deshalb einen Reverse Proxy mit gültigem Zertifikat (z.B. Nginx Proxy Manager, Caddy oder Traefik) vor den Container und leite deine Domain auf `http://<CONTAINER-IP>:80` weiter. Zum Spielen am Handy dann `https://<DEINE-DOMAIN>/#play` öffnen.

Die Hörproben (30 Sekunden) holt der Server über die Embed-Seite von Spotify, er braucht dafür Zugriff auf `open.spotify.com`. Das ist keine offizielle Schnittstelle: Ändert Spotify die Seite, erscheint statt der Hörprobe nur noch der Link "Open in Spotify".

## 6. Testen
Öffne deinen Browser und gehe auf: `http://<CONTAINER-IP>/`

Viel Spaß!
