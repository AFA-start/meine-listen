# Web Push – Meine Listen 0.6.0 Beta

Die PWA bleibt unter https://afa-start.github.io/meine-listen/index.html. Der getrennte Cloudflare Worker sendet zeitgesteuerte Web-Push-Nachrichten. Die Beta wird erst nutzbar, wenn der Betreiber den Worker, das SQL-Schema und die VAPID-Schlüssel eingerichtet hat. Außerhalb der offiziellen URL ist die Anbindung standardmäßig deaktiviert. Es wird kein Dropbox-Token an den Worker übermittelt.

## Betrieb auf Cloudflare

Vorhandene Ressourcen:

- Worker: `meine-listen-push` – https://meine-listen-push.arne-arnold.workers.dev
- D1: `meine-listen-reminders` (Binding `DB`)
- Die bereitgestellte Konfigurationsdatei enthält die Datenbank-ID. Sie ist kein Zugangsgeheimnis.

Die Cloudflare-D1-Datenbank sollte bei Erstellung in der EU-Jurisdiktion eingerichtet werden. Die Datenbankregion schränkt nicht die Worker-Ausführung oder die Verarbeitung bei Push-Diensten ein.

### Einmalige Einrichtung auf dem eigenen PC

Node.js (eine aktuell unterstützte Version, mindestens 22 für die mitgelieferten Tests) und ggf. Git installieren. Lade das Repository als ZIP herunter oder verwende einen lokalen Git-Klon. Öffne PowerShell im Projektordner und wechsle in den Worker-Ordner:

```powershell
cd push-worker
npx wrangler login
npx wrangler d1 execute meine-listen-reminders --remote --file=./schema.sql
node generate-keys.mjs
```

Der letzte Befehl erzeugt ein neues VAPID-Schlüsselpaar (P-256) und einen zufälligen Einladungscode. **Nur einmal ausführen, sofern noch keine Schlüssel eingerichtet sind.** Ein Schlüsselwechsel macht vorhandene Push-Abonnements ungültig. Die Werte niemals als Datei ins Repository oder in einen Chat kopieren.

Trage die jeweils passende Ausgabe lokal im Terminal ein, wenn Wrangler nach dem Wert fragt:

```powershell
npx wrangler secret put VAPID_PUBLIC_KEY
npx wrangler secret put VAPID_PRIVATE_KEY
npx wrangler secret put VAPID_SUBJECT
npx wrangler secret put ENROLLMENT_CODE
```

Für VAPID_SUBJECT eine erreichbare eigene Kontakt-E-Mail in der Form `mailto:name@example.org` verwenden. Der öffentliche Schlüssel ist zwar nicht geheim (er wird über /v1/config ausgeliefert), wird hier ebenfalls mit Wrangler hinterlegt, um die Einrichtung einheitlich zu halten. Privaten Schlüssel und Einladungscode sicher verwahren. Die Einladung ist ausschließlich für vertrauenswürdige Beta-Nutzer bestimmt.

Nachdem die Schlüssel eingerichtet sind:

```powershell
npx wrangler deploy
```

Wrangler verwendet die vorhandene D1-Bindung und aktiviert die minütliche Cron-Aufgabe aus `wrangler.json`. Keine zusätzlichen Dropbox-Berechtigungen oder Apple-/Google-Entwicklerkonten nötig. Keine Domain umziehen. Falls mehrere Cloudflare-Konten vorhanden sind, das Konto mit den vorbereiteten Worker-/D1-Ressourcen wählen.

Der folgende Aufruf muss JSON mit Version 1 und dem öffentlichen VAPID-Schlüssel liefern:

https://meine-listen-push.arne-arnold.workers.dev/v1/config

Wenn der Dienst noch nicht eingerichtet ist, zeigt die App einen Hinweis; Listen, Aufgaben und Dropbox bleiben nutzbar. Änderungen an Worker-Code können über `npx wrangler deploy` erneut veröffentlicht werden, ohne die Schlüssel neu zu generieren. Änderungen an der Konfiguration der Cron-Aufgabe ausschließlich in wrangler.json vornehmen.

## Aktualisierung von 0.5.0 auf 0.6.0 (bestehender Worker)

**Keine Schlüssel neu erzeugen.** Gruppen, Termine und Push-Abonnements bleiben erhalten. Im aktuellen Repository im Ordner `push-worker` zunächst die additive Migration ausführen:

```powershell
npx wrangler d1 execute meine-listen-reminders --remote --file=./migration-0.6.sql
npx wrangler deploy
```

Öffentliche Registrierung optional einmalig einrichten:

1. Cloudflare-Dashboard → **Turnstile → Add widget**. Name `Meine Listen Registrierung`, Hostname `meine-listen-push.arne-arnold.workers.dev`, Modus **Managed**, Rest of World, Pre-clearance deaktiviert. Nicht die GitHub-Pages-Domain auswählen: Das Widget wird in einem getrennten Worker-Frame geladen.
2. Die ausgegebene Sitekey und Secret Key als Worker-Variablen hinterlegen. Die Secret Key nie in GitHub/Chat kopieren.

```powershell
npx wrangler secret put TURNSTILE_SITE_KEY
npx wrangler secret put TURNSTILE_SECRET_KEY
```

3. `/v1/config` muss `"pairing":true` und `"enrollment":"turnstile"` melden. Bei fehlender Migration oder fehlender Turnstile-Konfiguration bleibt der Einladungszugang erhalten; vorhandene Gruppen und Push-Versand bleiben funktionsfähig. Teste eine neue Gruppe auf einem separaten Browserprofil und die Übernahme eines bestehenden Kontos. Die Freigabe ist auf 100 Gruppen, 30 öffentliche Registrierungen pro UTC-Tag und 5 pro IP-Tag begrenzt; das Limit kann auch durch legitime gemeinsame Internetanschlüsse erreicht werden. Nutzung und Kontingente beobachten.

## In der App

1. Einstellungen → Erinnerungen & Benachrichtigungen → Benachrichtigungen einrichten. Bei aktivierter öffentlicher Registrierung folgt die Sicherheitsprüfung, danach wird die Gruppe erzeugt. Ohne Turnstile ist der Einladungszugang weiterhin möglich.
2. Benachrichtigungen aktivieren. iOS: App installieren und vom Home-Bildschirm öffnen.
3. Testbenachrichtigung senden; bei Fehlern App neu starten, Berechtigungen prüfen, ggf. de-/reaktivieren.
4. In einer offenen Aufgabe auf Erinnerung hinzufügen tippen und einen zukünftigen Zeitpunkt wählen. Benachrichtigungen werden an alle registrierten Geräte der Gruppe gesendet.
5. Für weitere Geräte auf **Weiteres Gerät verbinden** klicken und den zehn Minuten gültigen Einmalcode im zweiten Gerät eingeben. Alternativ die Gruppe bewusst in Dropbox hinterlegen; auf dem zweiten Gerät **Gruppe aus Dropbox übernehmen** auswählen. Push danach separat aktivieren. Der dauerhafte Code bleibt in den erweiterten Einstellungen. Die eigentlichen Aufgaben werden wie bisher über Dropbox synchronisiert.
6. Erledigen/Löschen einer bekannten Aufgabe nimmt die Erinnerung bei der nächsten verfügbaren Verbindung zurück. Offline kann eine bereits geplante Meldung eintreffen.

Eine Erinnerungsgruppe kann auch ohne Dropbox verwendet werden. Für gleiche Aufgabentitel auf mehreren Geräten sollte derselbe Dropbox-Datenbestand vorhanden sein; bei fehlender lokaler Aufgabe ist der Benachrichtigungstext allgemein. Termine werden nicht in die JSON-Backup-Datei oder das Dropbox-Journal übernommen. Dauerhaften Kopplungscode im Passwortmanager sichern. Die Dropbox-Kopplungsdatei enthält optional den geheimen Gruppenschlüssel im privaten App-Ordner; sie ist kein Teil des Journals oder JSON-Exports. Bestehende andere Gruppen in Dropbox werden nicht überschrieben. Eine veraltete Verknüpfung kann in den Einstellungen separat gelöscht werden.

Die Terminwahl erfolgt in Geräte-Ortszeit, serverseitig als UTC-Epoch-Millisekunden. Es werden nur einmalige Erinnerungen unterstützt; maximal fünf Jahre im Voraus. Termine können nicht vollkommen offline auf dem Server geändert werden. Push ist Best Effort: Das OS oder Netz kann Nachrichten verzögern, eine Zustellung exakt zur Minute ist nicht garantiert. Die App kann nicht zuverlässig feststellen, ob eine vom Push-Dienst angenommene Nachricht wirklich auf einem Gerät angezeigt wurde.

## Sicherheit, Datenschutz, Grenzen

- Gruppe über zufälligen 256-Bit-Kopplungscode authentifiziert, auf dem Server nur dessen SHA-256-Hash; Gruppenerstellung erfordert eine serverseitig geprüfte Turnstile-Challenge mit passendem Hostnamen und Aktion oder den bisherigen Einladungscode. Die Sicherheitsprüfung läuft auf der Worker-Origin; sie kann nicht auf lokale App-Daten zugreifen. IP-Adressen werden zur Prüfung verwendet, für Tageslimits speichert D1 nur mit einem geheimen Schlüssel abgeleitete Kennungen. Diese werden täglich bereinigt (Tagesdaten höchstens rund drei Tage). Einmalcodes werden clientseitig zufällig erzeugt (96 Bit); D1 speichert nur den Hash, verschlüsselten Gruppenschlüssel und Ablaufzeit, Einlösung ist atomar einmalig. Unbenutzte abgelaufene Kopplungsdaten werden bei der täglichen Bereinigung entfernt. Wer den geheimen Kopplungscode hat, kann Termine und Abonnements der Gruppe verwalten, deshalb nur an eigene/vertrauenswürdige Geräte geben. Keine öffentlich zugänglichen Aufgaben oder Benutzerkonten.
- Nur die offizielle Web-Origin ist für Browser-CORS freigegeben; CORS ist keine Authentifizierung. Alle privaten Endpunkte prüfen zusätzlich den zufälligen Gruppencode. Push-Endpunkte sind auf bekannte Anbieter eingeschränkt, HTTPS ohne Weiterleitungen; die Abonnement-Schlüssel und der VAPID-Privatschlüssel bleiben im Worker/D1 bzw. Browser.
- Nachrichten werden nach RFC 8291 mit AES128GCM verschlüsselt, VAPID nach RFC 8292 signiert (Web Crypto). Payload umfasst nur Aufgaben-ID, Zeitpunkt bzw. Testkennzeichen. Der Service Worker versucht beim Empfang die Aufgabenbezeichnung lokal zu lesen. Der öffentliche Worker-Code enthält weder Anmeldedaten noch den VAPID-Privatschlüssel.
- Begrenzungen der Beta: höchstens 100 Gruppen, 10 Geräte und 500 Erinnerungen je Gruppe; höchstens 5 Zustellversuche pro Cron-Aufruf, maximal 5 Versuche je Gerät und Termin, begrenzte Wiederholungen bei vorübergehendem Fehler. Ein Test pro Gerät/Minute. Inaktive Abonnements werden bei HTTP 404/410 entfernt; aktiv deaktivierte Geräte werden aus der Datenbank entfernt.
- Datenbank enthält Erinnerungen bis 30 Tage nach dem Zeitpunkt und das entsprechende Zustellprotokoll; die tägliche Bereinigung läuft bei 03:00 UTC. Eine explizite Gruppenlöschung entfernt auch alle Geräte-Abonnements und Einmalcodes; die optionale Dropbox-Verknüpfung muss separat entfernt werden. Cloudflare und Push-Anbieter können technisch erforderliche Verbindungs-/Betriebsdaten verarbeiten. Keine automatische Löschung inaktiver Gruppen; Betreiber kann ggf. verwaiste Daten löschen.
- Zustellversuche bis zu 24 Stunden nach Fälligkeit, Push-TTL maximal 1 Stunde (Test: 60 Sekunden). Zustell-Leases und persistente Status verhindern normale Doppelzustellung; bei Absturz nach tatsächlicher Sendung, aber vor Status-Commit, ist eine Wiederholung möglich. Notification-Tag verringert doppelte Anzeigen.
- Der Worker hat keine Kenntnis vom Inhalt der Dropbox-Daten. Änderungen von alten/offline Geräten wirken auf Erinnerungen erst, wenn ein verbundenes aktuelles Gerät die Änderung erkennt.
- Bestehende Listen, Aufgaben und das IndexedDB-/Dropbox-Speicherformat bleiben unverändert.

## Tests

```powershell
node test.mjs
cd ..
node test-reminders.cjs
node test-dropbox.cjs
node test-sync.cjs
node test-import.cjs
node test-storage.cjs
```

Der Worker-Test verwendet tatsächliches SQLite, Web Crypto und unabhängige Node-Kryptographie zur Entschlüsselung/Signaturprüfung, aber keinen echten Push-Anbieter. Weitere lokale Tests simulieren Turnstile einschließlich Host-/Aktionsprüfung und Mengenlimits, verschlüsselte Einmalkopplung, Dropbox-Kopplungsdateien und Offline-Abbrüche. Reale Cloudflare-, iOS-, Android- und Windows-Zustellung muss nach Deployment mit Testaufgaben geprüft werden; der kostenlose Tarif kann die Zustellkapazität begrenzen.
