# Dropbox-Synchronisierung (0.4.8 Beta)

## Einrichtung für Anwender

Auf der offiziellen Website https://afa-start.github.io/meine-listen/index.html genügt Einstellungen → Dropbox-Synchronisierung → Mit Dropbox anmelden. Kein eigener App-Key erforderlich. Auf allen Geräten dasselbe Dropbox-Konto verwenden. Vorher JSON-Backup erstellen. Bei Installation als PWA gegebenenfalls im App-Fenster erneut anmelden.

## Eigene Installation oder eigene App-Registrierung

1. App über HTTPS bereitstellen. Keine privaten Daten, App-Secrets oder Tokens veröffentlichen.
2. In https://www.dropbox.com/developers/apps eine App mit Scoped access und **App folder** erstellen.
3. Unter Permissions `files.metadata.read`, `files.content.read`, `files.content.write` aktivieren. Unter OAuth 2 die exakte Redirect-URI der eigenen Installation hinzufügen.
4. App-Key in Einstellungen → Dropbox-Synchronisierung → Erweiterte Einstellungen eingeben und anmelden. Ein App-Secret ist nicht nötig.

Bereits eingerichtete Geräte behalten ihren App-Key. Bei bereits synchronisierten Daten ist der Wechsel auf einen anderen App-Key nur in einem separaten Browser-Kontext vorgesehen, da die Anwendungsordner getrennt sind. Die gemeinsame öffentliche Anwendungskennung ist nur auf der offiziellen GitHub-Pages-Adresse automatisch aktiv. Die Dropbox-App muss für weitere Benutzer freigegeben sein; eine Produktionsfreigabe ist separat erforderlich.

## Architektur und Grenzen

Die Dateien liegen im privaten Dropbox-Anwendungsordner. Die App speichert unveränderliche Änderungsdateien `ml-change-UUID.json` (keine zentrale Datei, die mehrere Geräte gleichzeitig überschreiben). Die vorhandene deterministische Feld-Zusammenführung nutzt logische Uhren; Löschungen bleiben erhalten. Bei gleichzeitigen Änderungen desselben Felds gewinnt die höhere logische Versionskennung, bei Gleichstand die ID. Bilder und die manuelle Listenreihenfolge werden mit übertragen; Aufgabensortierung und Darstellung bleiben lokal. Die Listenreihenfolge nutzt separate Dateien `ml-order-UUID.json` mit eigener Versionskennung. Ältere Clients ignorieren diese Dateien; für die Anzeige der manuellen Reihenfolge auf allen Geräten ist Version 0.4.5 oder neuer nötig. Offline-Änderungen liegen im Browserspeicher. Abgleich bei Start, Rückkehr und alle 30 Sekunden bei sichtbarer App, verzögert bei geöffnetem Bearbeitungsdialog. Keine garantierte Hintergrundsynchronisation. Dropbox empfiehlt für reine Browser-Apps kurzlebige Tokens ohne Refresh-Token; deshalb kann eine erneute Anmeldung erforderlich sein. Tokens nur im Sitzungsspeicher, keine Geheimnisse in den Quellcode. Kontowechsel erfordert einen separaten Browser-Kontext. Nur ein App-Fenster pro Gerät verwenden. Keine Journal-Kompaktierung. Änderungsdateien nicht einzeln löschen oder manuell editieren. Beim JSON-Import fügt Zusammenführen nur neue IDs hinzu; Ersetzen kann auch Löschungen erzeugen. Beim Gerätewechsel zuerst synchronisieren, nicht blind importieren. Regelmäßig JSON exportieren. Speicherplatz begrenzt, besonders bei Fotos. Bei Gerätewechsel von OneDrive auf Dropbox zunächst lokal exportieren; bisherige OneDrive-Daten werden nicht automatisch aus der Cloud übernommen. Der bisherige OneDrive-Adapter bleibt als Quellcode enthalten, wird aber nicht geladen.

## Teststatus

Lokale Merge-Tests und JavaScript-Syntax; echte Dropbox-Anmeldung, CORS, PWA-Installation und Mehrgeräte-Sync noch nicht live getestet. Vor produktiver Nutzung mit Testdaten prüfen.

Dokumentation: https://developers.dropbox.com/oauth-guide und https://www.dropbox.com/developers/documentation/http/documentation


Lokale externe Sicherungen ab 0.4.7: siehe README.md. Dropbox ist eine Synchronisierung, kein Ersatz für unabhängige Backups.
