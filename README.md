# Meine Listen

Schlanke, installierbare Aufgabenverwaltung für Windows, Linux, macOS, iOS und Android. MIT-Lizenz.

## Installation

GitHub Pages aus dem Branch `main`, Ordner `/ (root)`, aktivieren. App unter https://afa-start.github.io/meine-listen/index.html öffnen. In Einstellungen → Dropbox-Synchronisierung den eigenen Dropbox-App-Key einmalig eingeben und anmelden.
1. App bei Dropbox registrieren
Öffne diese Seite und melde dich mit deinem Dropbox-Konto an: https://www.dropbox.com/developers/apps/create?utm_source=chatgpt.com

Dropbox App Console – Create App

Wähle dort folgende Einstellungen:
1. Choose an API
Scoped access

2. Choose the type of access you need
App folder
Full Dropbox

Damit erhält unsere App nur Zugriff auf ihren eigenen Ordner, nicht auf deine übrigen Dropbox-Dateien.3. Name your app
Meine Listen AFA

Zur Dropbox-App-Registrierung 
Klicke anschließend bei Dropbox auf Create app.
2. Zugriffsrechte festlegen
Wechsle zur Registerkarte Permissions. Aktiviere dort genau diese drei Berechtigungen:
Files and folders[x] files.metadata.read
[x] files.content.read
[x] files.content.write

Speichere die Einstellungen über Submit.

Details und Beta-Einschränkungen: [SYNC.md](SYNC.md).


## Tests

`node test-sync.cjs` prüft die Zusammenführung. Live-Tests mit Dropbox und auf den Zielplattformen stehen noch aus.
