# Meine Listen

**Deine Aufgaben. Deine Listen. Deine Daten.**

Meine Listen ist eine schlanke, kostenlose Open-Source-Aufgabenverwaltung mit einer an Microsoft To Do (ehemals Wunderlist) angelehnten Oberfläche. Sie konzentriert sich auf das Wesentliche: Listen anlegen, Aufgaben erfassen, priorisieren und abhaken – ohne unnötig komplizierte Projektverwaltung.

Die App läuft als Progressive Web App (PWA) unter Windows, Linux, macOS, iOS/iPadOS und Android. Ein eigener Server ist nicht erforderlich. Die Synchronisierung über Dropbox ist optional.

[**App jetzt öffnen**](https://afa-start.github.io/meine-listen/index.html) · [Fehler melden und Ideen vorschlagen](https://github.com/AFA-start/meine-listen/issues) · [MIT-Lizenz](LICENSE)

**Entwicklungsstand:** 0.6.0 Beta – vereinfachte Einrichtung der Erinnerungen.

![Meine Listen unter Windows – Aufgabenlisten, erledigte Aufgaben und individuelles Hintergrundbild](screenshot.webp)

*Meine Listen als installierte Web-App unter Windows.*

## Datenschutz und Sicherheit

- **Ohne Dropbox:** Listen und Aufgaben bleiben im lokalen Browserspeicher (ab 0.4.10 in IndexedDB, bei fehlender Unterstützung weiterhin in LocalStorage). Bei optional aktivierten Terminerinnerungen werden nur die nachfolgend genannten Erinnerungsdaten separat übertragen.
- **Mit Dropbox:** Die Synchronisierungsdaten liegen in deinem privaten Dropbox-Anwendungsordner, nicht im öffentlichen GitHub-Repository.
- Die Anmeldung nutzt OAuth 2.0 mit PKCE. Ein App-Secret ist nicht erforderlich.
- Der App-Key ist eine öffentliche Anwendungskennung, kein Passwort und kein Zugriffstoken. Für die offizielle GitHub-Pages-Version ist eine gemeinsame öffentliche Anwendungskennung voreingestellt. Ein eigener App-Key bleibt optional.
- Bei dauerhafter Anmeldung speichert die App einen Refresh-Token getrennt von den Aufgabendaten im lokalen Browserspeicher und erneuert kurzlebige Zugriffstokens automatisch. Der Refresh-Token wird nicht in Backups oder Exporten gespeichert. JavaScript derselben Website-Origin kann auf den Browserspeicher zugreifen; nutze diese Option deshalb nur auf vertrauenswürdigen Geräten. Ohne die Option gilt die Anmeldung nur für die Browsersitzung. „Verbindung trennen“ löscht die gespeicherten Zugangsdaten auf diesem Gerät. Den Dropbox-Zugriff kannst du zusätzlich in deinem Dropbox-Konto widerrufen.
- **Optionale Web-Push-Erinnerungen (Beta):** Cloudflare speichert zufällige Gruppen-/Gerätekennungen, Aufgaben-IDs, Zeitpunkte und Push-Abonnements; keine Aufgabentitel, Listeninhalte oder Dropbox-Zugangsdaten. Der geheime Gruppenschlüssel bleibt auf verbundenen Geräten im lokalen Browserspeicher; optional kann er im privaten Dropbox-App-Ordner hinterlegt werden. Eine Einmal-Kopplung über einen zehn Minuten gültigen Code überträgt ihn verschlüsselt. Bei öffentlicher Registrierung prüft Cloudflare Turnstile die Anfrage auf Missbrauch; die Prüfung läuft in einem getrennten Frame ohne Zugriff auf lokale Aufgaben oder Dropbox-Zugangsdaten. Cloudflare verarbeitet dabei technisch erforderliche Verbindungsdaten (u. a. IP-Adresse); tägliche Registrierungsgrenzen verwenden kurzlebige, abgeleitete Kennungen statt Klartext-IP-Adressen. Der jeweilige Push-Dienst vermittelt verschlüsselte Benachrichtigungen. Ein Gerät kann den Aufgabentitel aus seinem lokalen Datenbestand anzeigen. Die Erinnerungsdatenbank ist in der EU eingerichtet, die Worker-Ausführung und Push-Dienste können an anderen Standorten erfolgen. Die Gruppe lässt sich in den Einstellungen löschen.
- Lösche den Browserspeicher nicht unbedacht. Sichere deine Aufgaben regelmäßig über **Einstellungen → Daten exportieren (JSON)**.

## Funktionen

- Beliebig viele eigene Aufgabenlisten, direkt unter „Neue Liste“ in der Seitenleiste. Reihenfolge per Drag & Drop oder über die Schaltfläche ↕ neben „Neue Liste“ ändern. Manuelle Reihenfolge wird mit Dropbox abgeglichen (ab Version 0.4.5).
- Aufgaben erstellen, bearbeiten, verschieben, abhaken und löschen.
- Aufgaben mit einem Stern als wichtig markieren.
- Standardlisten „Mein Tag“, „Wichtig“ und „Aufgaben“ am unteren Rand der Seitenleiste.
- Erledigte Aufgaben ein- und ausblenden, Aufgaben suchen und sortieren.
- Individuelle Farben und eigene Hintergrundbilder pro Liste.
- Helle und dunkle Darstellung.
- Lokale Datenspeicherung in IndexedDB (ab 0.4.10) und Offline-Nutzung nach dem ersten vollständigen Laden.
- JSON-Export und -Import zur Datensicherung, mit wahlweisem Zusammenführen oder Ersetzen.
- Optionale automatische lokale Sicherung in einen gewählten Ordner (unterstützte Browser), Schutz vor automatischer Speicherbereinigung und Backup-Hinweis.
- Optionales PowerShell-Werkzeug für den Umstieg von Microsoft To Do.
- Optionale geräteübergreifende Dropbox-Synchronisierung, einschließlich Hintergrundbildern.
- Optionale einmalige Terminerinnerungen mit Web Push, auch bei geschlossener App (Beta; vereinfachte Registrierung ab 0.6.0).

Auf komplexe Terminplanung, wiederkehrende Erinnerungen, ausführliche Aufgabenbeschreibungen und Unteraufgaben wird derzeit bewusst verzichtet.

## App starten und installieren

Öffne zunächst **[Meine Listen](https://afa-start.github.io/meine-listen/index.html)** im Browser. Du kannst sofort mit der Aufgabenverwaltung beginnen, auch ohne Dropbox-Konto und ohne App-Installation.

Wenn du Meine Listen lieber wie ein eigenständiges Programm starten möchtest, installiere die Web-App:

| Betriebssystem | Installation |
| --- | --- |
| Windows 11 | In Edge oder Chrome öffnen und über das Browsermenü als App installieren. |
| Linux | In Chrome, Chromium oder Edge öffnen und die angebotene Installationsfunktion nutzen. |
| macOS | In Safari „Zum Dock hinzufügen“ wählen (sofern verfügbar) oder einen Chromium-Browser verwenden. |
| iOS / iPadOS | In Safari öffnen, das Teilen-Menü aufrufen und „Zum Home-Bildschirm“ wählen. |
| Android | In Chrome öffnen und im Menü „App installieren“ bzw. „Zum Startbildschirm hinzufügen“ wählen. |

Die Bezeichnung der Menüpunkte kann je nach Browser und Version abweichen. Die App wird nicht über einen App-Store verteilt. Ohne Installation bleibt sie als normale Website nutzbar.

## Synchronisierung mit Dropbox (optional)

Wenn du deine Aufgaben auf mehreren Geräten nutzen möchtest, genügt ein vorhandenes Dropbox-Konto. Die Daten bleiben im privaten Anwendungsordner deines Kontos. Für die offizielle Version ist keine eigene App-Registrierung mehr nötig.

1. Öffne [Meine Listen](https://afa-start.github.io/meine-listen/index.html).
2. Wähle **Einstellungen → Dropbox-Synchronisierung → Mit Dropbox anmelden**.
3. Lasse auf einem eigenen, vertrauenswürdigen Gerät „Auf diesem Gerät angemeldet bleiben“ aktiviert. Melde dich direkt bei Dropbox an und bestätige den Zugriff. Bei einem Update von 0.4.8 oder älter ist dafür einmalig eine neue Anmeldung nötig.

Verwende auf weiteren Geräten dasselbe Dropbox-Konto. Bereits eingerichtete Verbindungen behalten ihren bisherigen App-Key. Ein eigener App-Key ist weiterhin über **Erweiterte Einstellungen** möglich, beispielsweise bei einer selbst gehosteten Version. Die Einrichtung für Entwickler steht in [SYNC.md](SYNC.md).

Die gemeinsame App-Registrierung befindet sich derzeit im Dropbox-Entwicklungsmodus; die Anzahl der Nutzer kann daher begrenzt sein. Eine Produktionsfreigabe wird bei Bedarf separat beantragt.

### So funktioniert der Abgleich

Änderungen werden sofort lokal gespeichert. Bei geöffneter, sichtbarer App erfolgt der Cloud-Abgleich automatisch etwa alle 30 Sekunden, nach lokalen Änderungen auch früher. Über die Einstellungen kannst du ihn manuell anstoßen. Links unten zeigt die App den Dropbox-Status und den Zeitpunkt des letzten erfolgreichen Abgleichs an.

Die manuelle Listenreihenfolge wird separat in JSON-Dateien mit dem Präfix `ml-order-` synchronisiert. Alle Geräte sollten dafür Version 0.4.5 oder neuer verwenden. Bei konkurrierenden Sortierungen gewinnt eine deterministische Versionskennung. Noch nicht in der Reihenfolge enthaltene Listen werden angehängt.

Statt einer ständig überschriebenen zentralen Datei verwendet Meine Listen einzelne JSON-Änderungsdateien. Die App führt Änderungen verschiedener Geräte zusammen. Bei einer gleichzeitigen Änderung desselben Aufgabenfelds entscheidet eine deterministische Versionskennung.

Offline vorgenommene Änderungen werden nach Wiederherstellung der Verbindung übertragen, sofern der Dropbox-Zugriff nicht widerrufen wurde. Mit dauerhafter Anmeldung werden abgelaufene Zugriffstokens automatisch erneuert. Weitere Details: [SYNC.md](SYNC.md).

## Terminerinnerungen (Web Push, optional)

Die offizielle Ausgabe von Meine Listen unterstützt ab 0.5.0 einmalige Terminerinnerungen. Voraussetzung ist der eingerichtete Cloudflare-Erinnerungsdienst; ab 0.6.0 ist bei eingerichtetem Turnstile-Schutz eine Anmeldung ohne Einladungscode möglich. Vorhandene Aufgaben und Dropbox-Synchronisierung funktionieren auch ohne den Dienst.

1. Öffne **Einstellungen → Erinnerungen & Benachrichtigungen**. Wähle **Benachrichtigungen einrichten**. Die App erstellt nach einer Sicherheitsprüfung eine private Erinnerungsgruppe; ein eigenes Cloudflare-Konto ist nicht nötig. Solange die öffentliche Registrierung noch nicht freigegeben ist, bleibt der Einladungszugang verfügbar.
2. Aktiviere **Benachrichtigungen** auf jedem gewünschten Gerät und bestätige die Systemabfrage. Unter iOS/iPadOS muss die Web-App auf dem Home-Bildschirm installiert und von dort gestartet sein.
3. Sende zunächst eine Testbenachrichtigung.
4. Öffne eine Aufgabe, wähle **Erinnerung hinzufügen** und lege Datum und Uhrzeit fest. Der Erinnerungszeitpunkt wird erst nach Bestätigung durch den Server als gespeichert angezeigt.
5. Klicke auf **Weiteres Gerät verbinden** und gib den einmalig gültigen Code auf dem zweiten Gerät ein. Alternativ hinterlege die Gruppe in deinem privaten Dropbox-App-Ordner und wähle auf dem zweiten Gerät **Gruppe aus Dropbox übernehmen**. Aktiviere Push auf jedem Gerät separat. Der dauerhafte Wiederherstellungscode bleibt in den erweiterten Einstellungen verfügbar.

Erinnerungen werden separat und nicht als Dropbox-Änderungsdateien verwaltet. Dadurch bleibt die bestehende Datenstruktur kompatibel. Ein Gerät, auf dem die Aufgabe noch nicht vorhanden ist, erhält eine allgemeine Benachrichtigung. Terminerstellung, Änderung und manuelles Entfernen benötigen Internetzugang. Beim Erledigen/Löschen einer bekannten Aufgabe wird die Erinnerung abgebrochen, sobald ein verbundenes Gerät die Änderung lokal gespeichert hat und den Dienst erreicht. Offline-Änderungen können eine bereits geplante Meldung deshalb nicht sofort stoppen. Eine noch nicht synchronisierte Aufgabe kann nicht zuverlässig auf einem anderen Gerät vollständig angezeigt werden.

Die minutengenaue Planung und Zustellung sind Best Effort; Systemberechtigungen, Fokus-Modus, fehlendes Internet, Cloudflare-Limits oder andere Zustellprobleme können Erinnerungen verzögern oder verhindern. Nur Geräte mit aktivem Push-Abonnement erhalten Meldungen. Bei älteren App-Versionen wird das Erledigen/Löschen erst dann an den Erinnerungsdienst übermittelt, wenn ein verbundenes Gerät ab 0.5.0 die Änderung erkannt hat. Bereits fällige Erinnerungsdaten werden nach 30 Tagen bereinigt; Zustellversuche erfolgen bis zu 24 Stunden nach dem Termin, Push-Dienste können Nachrichten zusätzlich innerhalb ihres TTL puffern.

Die bisherigen JSON-Datensicherungen umfassen weiterhin Aufgaben und Listen, aber nicht die separat im Erinnerungsdienst gespeicherten Termine oder den Kopplungscode. Bewahre den dauerhaften Code bei Bedarf in deinem Passwortmanager auf. Die optionale Kopplungsdatei `ml-reminder-group-v1.json` in Dropbox ist unabhängig von Aufgaben und Backups und lässt sich über die Erinnerungs-Einstellungen entfernen. Eine bereits vorhandene andere Gruppe in Dropbox wird nicht überschrieben; bei einer veralteten Verknüpfung diese bewusst entfernen und neu hinterlegen. Über die Einstellungen kannst du Push auf einem Gerät abstellen, ein Gerät von der Gruppe trennen oder die gesamte Gruppe samt Erinnerungsdaten löschen. Die Bedienungs- und Betreiberhinweise finden sich in [PUSH.md](PUSH.md).

## Umstieg von Microsoft To Do

Mit dem optionalen Exportskript kannst du deine Microsoft-To-Do-Listen und Aufgaben in Meine Listen übernehmen. Das Skript nutzt die offizielle Microsoft Graph API mit ausschließlich lesendem Zugriff (`Tasks.Read`). Es benötigt keine eigene App-Registrierung, sofern Microsoft die Anmeldung über die Standardanwendung von Microsoft Graph PowerShell für dein Konto zulässt.

### Export unter Windows

1. Installiere bei Bedarf [PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows) und öffne PowerShell 7 (nicht die ältere Windows PowerShell 5.1).
2. Lade [Export-Microsoft-ToDo.ps1](https://github.com/AFA-start/meine-listen/blob/main/Export-Microsoft-ToDo.ps1) über die Download-Funktion von GitHub herunter und wechsle in PowerShell in das Download-Verzeichnis.
3. Installiere einmalig das offizielle Graph-Authentifizierungsmodul und starte das Skript:

```powershell
Install-Module Microsoft.Graph.Authentication -Scope CurrentUser -MinimumVersion 2.37.0
Unblock-File -LiteralPath .\Export-Microsoft-ToDo.ps1
.\Export-Microsoft-ToDo.ps1
```

Melde dich bei Microsoft mit dem Konto an, das du in Microsoft To Do verwendest. Bestätige den Lesezugriff auf deine Aufgaben. Das Skript erstellt `Meine-Listen-Import.json` im aktuellen Verzeichnis. Es verändert keine Daten in Microsoft To Do. Die Exportdatei enthält persönliche Daten: Bitte nicht in GitHub hochladen.

Falls die Standardanmeldung fehlschlägt, kannst du für ein privates Microsoft-Konto `-TenantId consumers` ausprobieren. Alternativ unterstützt das Skript `-DeviceCode`, soweit Microsoft diese Anmeldemethode für das Konto zulässt. Ein erneuter Export benötigt einen anderen Dateinamen (`-OutputPath`) oder ausdrücklich `-Force`.

### Import in Meine Listen

1. Wenn du Dropbox nutzt, führe zunächst einen Abgleich durch und sichere deinen aktuellen Datenbestand über **Einstellungen → Daten exportieren (JSON)**.
2. Öffne **Einstellungen → Daten importieren (JSON)** und wähle `Meine-Listen-Import.json`.
3. Prüfe die angezeigte Zahl neuer Listen und Aufgaben.
4. Wähle **Vorhandene Daten behalten (zusammenführen)**. Bereits vorhandene IDs werden nicht überschrieben; wiederholte Importe derselben Microsoft-IDs erzeugen keine Duplikate. Neu erzeugte IDs (beispielsweise nach dem Verschieben einer Aufgabe in eine andere Microsoft-Liste) können dennoch zu einem weiteren Eintrag führen. Identisch benannte, unabhängig angelegte Aufgaben werden bewusst nicht automatisch zusammengelegt.
5. Bei aktivierter Dropbox-Synchronisierung werden die neuen Einträge nach dem Import abgeglichen.

Die Standardliste von Microsoft wird auf „Aufgaben“ abgebildet; eigene Listen, Aufgabentitel, Erledigt-Status, Wichtigkeit und Erstellungsdatum werden übernommen. Farben sind zunächst blau. Termine, Erinnerungen, „Mein Tag“, Notizen, Unteraufgaben, Anhänge und sonstige Zusatzinformationen werden nicht übertragen. Überlange Titel oder Listennamen werden mit Warnung gekürzt. Bereits synchronisiert gelöschte IDs werden beim Zusammenführen nicht wiederhergestellt.

Der Export ist ein einmaliger Umzug, keine laufende Synchronisierung mit Microsoft To Do. Der Import ist automatisiert mit Testdaten geprüft; ein Live-Test der Microsoft-Anmeldung und des PowerShell-Exports steht noch aus.

## Lokale Datensicherung ohne Cloud

Ab Version 0.4.10 werden Aufgaben, Hintergrundbilder und der Synchronisierungsstand in der lokalen Browser-Datenbank IndexedDB gespeichert. Beim Update wird der bisherige LocalStorage-Datenbestand automatisch und erst nach erfolgreichem Datenbank-Schreibvorgang übertragen. Dropbox-Anmeldedaten bleiben unverändert. IndexedDB bietet in modernen Browsern erheblich mehr Spielraum als LocalStorage, unterliegt aber weiterhin den Speichergrenzen des Browsers. Bei einem Speicherfehler zeigt die App einen dauerhaften Hinweis: Bitte aktuelle Daten als JSON exportieren und nicht unbedacht die Browserdaten löschen. Wenn die Datenbank nicht zur Verfügung steht, wird der bestehende LocalStorage-Bestand soweit möglich beibehalten. Verwende nach dem Update nur die neue App-Version und schließe andere App-Fenster.

Unter **Einstellungen → Lokale Datensicherung** kannst du dauerhaften Browserspeicher anfordern und einen Sicherungsordner auswählen. Unterstützte Chromium-Browser (z. B. Chrome und Edge auf Windows und Linux) können nach Freigabe des Ordners bei Änderungen automatisch eine neue JSON-Sicherungsdatei anlegen. Ältere Sicherungen bleiben erhalten. Die App löscht keine Dateien; räume alte Sicherungen bei Bedarf selbst auf.

Der Ordnerzugriff kann nach einem Neustart eine erneute Freigabe erfordern. Die Sicherung läuft nur bei geöffneter App. Auf Browsern ohne File System Access API, insbesondere Safari auf iOS, stehen der manuelle JSON-Export und Dropbox zur Verfügung. Die App zeigt einen dezenten Hinweis, wenn keine aktuelle automatische Sicherung oder kürzlich erfolgreiche Dropbox-Synchronisierung bekannt ist. Ein manueller Download wird nicht als nachgewiesene Sicherung gewertet.

Der dauerhafte Browserspeicher schützt, wenn der Browser ihn genehmigt, gegen automatische Bereinigung bei Speicherplatzmangel. Er schützt nicht gegen absichtliches Löschen der Websitedaten oder des Browserprofils. Eine externe JSON-Datei bleibt bei einer solchen Löschung erhalten. Zur Wiederherstellung öffne **Einstellungen → Daten importieren (JSON)**. Die Sicherungsdateien enthalten Aufgaben und Hintergrundbilder, aber keine Dropbox-Zugangsdaten oder Synchronisierungsmetadaten. Sichere den Ordner zusätzlich auf einem anderen Datenträger, wenn du dich gegen einen Festplattendefekt schützen möchtest.

## Beta-Status und bekannte Einschränkungen

Meine Listen befindet sich noch in der Erprobung. Die erste Dropbox-Anmeldung und ein geräteübergreifender Synchronisierungstest waren nach Rückmeldung des Anwenders erfolgreich. Eine vollständige Testmatrix für alle Betriebssysteme und Browser liegt noch nicht vor.

- Bei geschlossener App ist keine automatische Hintergrundsynchronisierung garantiert.
- Verwende möglichst nur ein App-Fenster pro Gerät.
- Der JSON-Import bietet Zusammenführen und Ersetzen. Nur beim Ersetzen können vorhandene Einträge gelöscht und diese Löschungen synchronisiert werden. Vorher sichern; für einen normalen Gerätewechsel genügt der Dropbox-Abgleich.
- Änderungsdateien werden derzeit nicht automatisch zusammengefasst. Bitte nicht einzeln löschen oder manuell bearbeiten.
- Hintergrundbilder beanspruchen lokalen Speicherplatz. IndexedDB verringert die Gefahr einer vollen LocalStorage-Quote, bietet aber keinen unbegrenzten oder garantierten Speicher.

## Eigene Version betreiben und entwickeln

Die App besteht aus HTML, CSS und JavaScript und benötigt für den Betrieb keinen Build-Prozess und keine externen Programmbibliotheken.

```bash
git clone https://github.com/AFA-start/meine-listen.git
cd meine-listen
python3 -m http.server 8000
```

Für den lokalen Test öffne `http://localhost:8000/index.html`. Für die Dropbox-Anmeldung ist eine passende registrierte Redirect-URI erforderlich. Für die reguläre Bereitstellung empfiehlt sich HTTPS, beispielsweise über GitHub Pages (Branch `main`, Ordner `/ (root)`).

| Datei | Aufgabe |
| --- | --- |
| `index.html` | Benutzeroberfläche und Aufgabenverwaltung |
| `dropbox.js` | Dropbox-Anmeldung und Synchronisierung |
| `test-dropbox.cjs` | Simulierte Tests für Anmeldung und Token-Erneuerung |
| `sync-core.js` | Zusammenführen von Änderungen |
| `storage-core.js`, `test-storage.cjs` | Lokale Datenbank, Migration und simulierte Speichertests |
| `reminders.js`, `push-worker/` | Optionaler Erinnerungsdienst, Web-Push-Backend und Deployment |
| `manifest.webmanifest`, `sw.js` | Installation als PWA und Offline-Funktion |
| `test-sync.cjs` | Automatisierte Tests der Zusammenführungslogik |
| `import-core.js`, `test-import.cjs` | JSON-Import und automatisierte Importtests |
| `Export-Microsoft-ToDo.ps1` | Read-only-Export aus Microsoft To Do |
| `SYNC.md` | Technische Dokumentation der Synchronisierung |

Mit installiertem Node.js lässt sich der lokale Merge-Test starten:

```bash
node test-sync.cjs
node test-import.cjs
node test-dropbox.cjs
node test-storage.cjs
node test-reminders.cjs
node push-worker/test.mjs # Node.js 22+ mit SQLite
```

## Feedback und Mitarbeit

Fehlerberichte und Verbesserungsvorschläge sind willkommen. Lege dafür ein [GitHub-Issue](https://github.com/AFA-start/meine-listen/issues) an. Bei Fehlern helfen die App-Version, Betriebssystem und Browser, eine kurze Beschreibung der Schritte und gegebenenfalls ein Screenshot. Bitte keine privaten Aufgaben, App-Secrets oder Zugriffstokens veröffentlichen.

Auch Pull Requests sind willkommen. Ziel bleibt eine unkomplizierte, übersichtliche Aufgabenverwaltung.

## Lizenz

Meine Listen steht unter der [MIT-Lizenz](LICENSE). Das Projekt ist eigenständig und steht in keiner Verbindung zu Microsoft oder Dropbox.
