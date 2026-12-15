# Dropbox-Synchronisierung (0.4.7 Beta)

## Einrichtung

1. Den Inhalt dieses Ordners als öffentliche statische Website auf GitHub Pages veröffentlichen (HTTPS). Keine privaten Daten oder Tokens hochladen. Geplante Adresse: https://afa-start.github.io/meine-listen/index.html . Repository → Settings → Pages → Deploy from a branch → main / root.
2. Mit dem Dropbox-Konto https://www.dropbox.com/developers/apps aufrufen und eine App erstellen: Scoped access, **App folder** (nicht Full Dropbox), eindeutiger App-Name.
3. Unter Permissions `files.metadata.read`, `files.content.read`, `files.content.write` aktivieren und speichern. Unter Settings → OAuth 2 → Redirect URIs die **exakte** App-Adresse `https://afa-start.github.io/meine-listen/index.html` hinzufügen. App key kopieren, kein App secret erforderlich. Dieselbe Adresse auf allen Geräten aufrufen.
4. In der PWA Einstellungen → Dropbox-Synchronisierung → eigenen App-Key eingeben → Mit Dropbox anmelden. Auf weiteren Geräten denselben App-Key und dasselbe Dropbox-Konto nutzen. Der App-Key wird lokal gespeichert und ist nicht im öffentlichen Quellcode voreingestellt. Bereits eingerichtete Geräte behalten ihre Konfiguration. App-Key nicht mit App-Secret oder Zugriffstoken verwechseln. Vorher JSON-Backup erstellen. Bei Installation als PWA gegebenenfalls im App-Fenster erneut anmelden.

## Architektur und Grenzen

Die Dateien liegen im privaten Dropbox-Anwendungsordner. Die App speichert unveränderliche Änderungsdateien `ml-change-UUID.json` (keine zentrale Datei, die mehrere Geräte gleichzeitig überschreiben). Die vorhandene deterministische Feld-Zusammenführung nutzt logische Uhren; Löschungen bleiben erhalten. Bei gleichzeitigen Änderungen desselben Felds gewinnt die höhere logische Versionskennung, bei Gleichstand die ID. Bilder und die manuelle Listenreihenfolge werden mit übertragen; Aufgabensortierung und Darstellung bleiben lokal. Die Listenreihenfolge nutzt separate Dateien `ml-order-UUID.json` mit eigener Versionskennung. Ältere Clients ignorieren diese Dateien; für die Anzeige der manuellen Reihenfolge auf allen Geräten ist Version 0.4.5 oder neuer nötig. Offline-Änderungen liegen im Browserspeicher. Abgleich bei Start, Rückkehr und alle 30 Sekunden bei sichtbarer App, verzögert bei geöffnetem Bearbeitungsdialog. Keine garantierte Hintergrundsynchronisation. Dropbox empfiehlt für reine Browser-Apps kurzlebige Tokens ohne Refresh-Token; deshalb kann eine erneute Anmeldung erforderlich sein. Tokens nur im Sitzungsspeicher, keine Geheimnisse in den Quellcode. Kontowechsel erfordert einen separaten Browser-Kontext. Nur ein App-Fenster pro Gerät verwenden. Keine Journal-Kompaktierung. Änderungsdateien nicht einzeln löschen oder manuell editieren. Beim JSON-Import fügt Zusammenführen nur neue IDs hinzu; Ersetzen kann auch Löschungen erzeugen. Beim Gerätewechsel zuerst synchronisieren, nicht blind importieren. Regelmäßig JSON exportieren. Speicherplatz begrenzt, besonders bei Fotos. Bei Gerätewechsel von OneDrive auf Dropbox zunächst lokal exportieren; bisherige OneDrive-Daten werden nicht automatisch aus der Cloud übernommen. Der bisherige OneDrive-Adapter bleibt als Quellcode enthalten, wird aber nicht geladen.

## Teststatus

Lokale Merge-Tests und JavaScript-Syntax; echte Dropbox-Anmeldung, CORS, PWA-Installation und Mehrgeräte-Sync noch nicht live getestet. Vor produktiver Nutzung mit Testdaten prüfen.

Dokumentation: https://developers.dropbox.com/oauth-guide und https://www.dropbox.com/developers/documentation/http/documentation


Lokale externe Sicherungen ab 0.4.7: siehe README.md. Dropbox ist eine Synchronisierung, kein Ersatz für unabhängige Backups.
