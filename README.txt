MEINE LISTEN – Version 0.4.8 Beta (MIT)

Windows, Linux, macOS, iOS/iPadOS, Android: installierbare Progressive Web App.
Schnelltest: index.html im Browser öffnen; lokale Speicherung ist bei file:// browserabhängig. Empfohlen: HTTPS oder lokaler Test via python -m http.server 8000 und http://localhost:8000/index.html .

Installation: Inhalt dieses Verzeichnisses auf HTTPS-Webserver (z.B. GitHub Pages) laden. Unter Linux/Windows Chrome, Chromium oder Edge öffnen und App installieren, sofern der Browser dies anbietet. Unter macOS Safari zum Dock hinzufügen oder Chromium-Browser installieren. iOS: Safari → Teilen → Zum Home-Bildschirm. Android: Chrome → App installieren. Nach vollständigem Laden auch offline nutzbar. Keine nativen Store-Pakete.

„Neue Liste“ direkt unter der Suche; Listen darunter (per Drag & Drop oder Sortierschaltfläche manuell sortierbar), Standardlisten unten, eigene Hintergrundbilder, Aufgaben abhaken und markieren. Mein Tag zeigt für das aktuelle Datum markierte Aufgaben. Aufgaben bleiben in der ursprünglichen Liste. Einstellungen: JSON-Export und -Import (Zusammenführen oder Ersetzen). Microsoft-To-Do-Export mit Export-Microsoft-ToDo.ps1, siehe README.md. Regelmäßig sichern. Kein Zugriff durch Microsoft oder GitHub auf Aufgaben über den öffentlichen Quellcode. Cloud-Synchronisierung optional mit Dropbox, siehe SYNC.md. Auf der offiziellen GitHub-Pages-Adresse genügt die Dropbox-Anmeldung; eigener App-Key optional in erweiterten Einstellungen. Bestehende Konfigurationen bleiben erhalten. Keine Veröffentlichung durch dieses Paket.

Lizenz: MIT, siehe LICENSE. Eigenständiges Projekt, keine Microsoft-App.

Lokale Datensicherung: Einstellungen → Lokale Datensicherung. Unterstützte Browser können nach Ordnerfreigabe automatisch versionierte JSON-Dateien speichern. Sonst manueller Export. Dauerhaften Browserspeicher kann man separat anfordern.
