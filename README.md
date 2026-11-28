# LabelCrop ✂️

Schneidet Versandetiketten aus A4-PDFs aus und liefert eine druckfertige
Label-PDF – im Browser, ohne Upload, ohne Installation.

**Live:** https://labelcrop.tourelleworks.de

## Das Problem

Versandetiketten (z. B. eBay-Label mit Internetmarke der Deutschen Post) kommen
als A4-PDF, auf der das eigentliche Label nur einen kleinen Bereich links oben
belegt. Für den Etikettendrucker ist das unbrauchbar: Papierverschwendung,
falscher Maßstab, Zuschneiden per Hand.

Ein CropBox-Trick (nur den sichtbaren Bereich im Viewer verkleinern) hilft nicht:
Druckertreiber ignorieren die CropBox gern und drucken doch die ganze A4-Seite.

## Die Lösung

LabelCrop legt eine **neue Seite in Etikettengröße** an und zeichnet den
Label-Bereich der Quellseite als Form-XObject hinein. Das Ergebnis hat eine
echte MediaBox in Labelgröße; Text und Data-Matrix-Code bleiben vektoriell.

## Funktionen

- **Drag & Drop** oder Dateiauswahl, mehrere PDFs gleichzeitig
- **Label-Typ** erkennen (derzeit: Deutsche Post Internetmarke über eBay);
  in den Feineinstellungen lässt sich ein fester Bereich für alle Dateien angeben
- **Ausschnitt ändern:** Klick aufs Vorschaubild oder „Ausschnitt ändern“ zeigt
  die ganze Seite; Rahmen verschieben, an Ecken und Kanten ziehen, das Ergebnis
  daneben folgt live; nur für dieses Label übernehmen oder als eigenen Label-Typ
  speichern – nicht erkannte Labels gleicher Seitengröße nutzen ihn dann als
  Vermutung, dauerhaft gilt er nach fester Auswahl; eigene Etikettenformate
  ebenso; beides lässt sich wieder löschen
- **Etikettenformat:** 100 × 150 mm Thermodrucker, Brother, DYMO, A6,
  Endlosrolle, eigene Größe; dazu Drehung 0/90/180/270° oder automatisch,
  Einpassen oder 100 %, Lage zentriert oder oben bündig, Rand – wird gemerkt;
  eingerichtet schrumpfen die Einstellungen auf eine Zeile
- **Testdruck** zum Kalibrieren: Rahmen, Pfeil zum Seitenanfang, 50-mm-Linien
- **Vorschau** des Ergebnisses auf jeder Karte, das Original zeigt der Editor
- **Stapel-Leiste** am Fensterrand: Anzahl, „Alle drucken“, „Als eine PDF
  speichern“; fragt vor dem Druck nach, wenn Labels zu prüfen sind, und danach,
  ob die Liste geleert werden soll
- **Doppelte Dateien** werden in der Liste markiert
- **Drucken** über den Browser-Druckdialog – das Papierformat ist dabei schon
  die Etikettengröße (jede Seite wird mit 600 dpi gerastert und als HTML-Seite
  mit `@page`-Größe gedruckt); oder **speichern**, einzeln oder alle Labels
  in einer PDF
- **Drucken ohne Dialog:** Chrome per Verknüpfung mit `--kiosk-printing` starten,
  dann geht jeder Druck sofort an den Windows-Standarddrucker; oder
  [LabelCrop Desktop](desktop/README.md) (Java + PDFBox), das direkt an einen frei
  wählbaren Etikettendrucker druckt
- **PWA**: installierbar als Desktop-App, offline nutzbar, öffnet PDFs per
  „Öffnen mit“ (Chrome/Edge)
- **Datenschutz**: alles läuft lokal im Browser, nichts verlässt das Gerät

## Projektstruktur

Die App liegt im Wurzelverzeichnis und wird von dort direkt unter der eigenen
Domain ausgeliefert.

```
.
├── index.html          # Grundgerüst, Formular, Ergebnis-Vorlage
├── style.css           # Styling (Look wie tourelleworks.de)
├── app.js              # Oberfläche: Dateien, Einstellungen, Vorschau, Download, PWA
├── cropper.js          # Kern: Geometrie + Zuschneiden mit pdf-lib (DOM-frei, in Node testbar)
├── profiles.js         # Daten: Label-Profile (Koordinaten) und Zielformate
├── vendor/             # pdf-lib und pdf.js als Kopie (kein CDN), siehe vendor/README.md
├── icons/              # App-Icons, Favicon
├── manifest.json       # PWA-Manifest inkl. file_handlers für PDFs
├── service-worker.js   # Offline-Cache, automatische Updates
├── test/               # Node-Tests (layout.test.js) und Skript für echte Dateien
├── desktop/            # LabelCrop Desktop: Java + PDFBox, Direktdruck ohne Dialog (eigene README)
├── wrangler.jsonc      # Cloudflare: Worker nur mit Dateien, eigene Domain
└── .assetsignore       # was nicht ausgeliefert wird (Tests, Desktop-Variante, README)
```

## Lokal starten

Service Worker und pdf.js-Worker funktionieren nicht über `file://`, es
braucht einen Webserver. Im Projektordner:

```
python -m http.server 8000
```

Dann http://localhost:8000 öffnen.

## Tests

Ohne Abhängigkeiten, nur Node (≥ 20):

```
node --test test/layout.test.js test/profiles.test.js
node test/crop-sample.js "test/samples/<label>.pdf" out.pdf brother-62-endless
```

Beispiel-PDFs mit echten Adressen liegen nur lokal in `test/samples/`
(gitignored).

## Neues Label-Profil anlegen

Als Nutzer: Datei laden, „Ausschnitt ändern“, Rahmen ziehen, Namen
vergeben, „Als Label-Typ speichern“. Der Typ liegt im Browser-Speicher des
Geräts (`localStorage`, Schlüssel `labelcrop-custom-formats`).

Als eingebautes Profil für alle: in `profiles.js` einen Eintrag ergänzen –
Position und Größe des Labels in mm ab der linken oberen Ecke der Seite,
erwartete Seitengröße und, falls möglich, Textmuster zur Erkennung. Kein
weiterer Code nötig.

## Deployment

Seit 2026-11-28 ein **Cloudflare-Worker nur mit Dateien** (`wrangler.jsonc`) unter
`labelcrop.tourelleworks.de`; vorher GitHub Pages. Grund: Das Anmelde-Cookie des
TourelleWorks-Kontos gilt für alle `*.tourelleworks.de` und landete bei GitHub.

Ausrollen: `npx wrangler deploy` im Repo-Ordner. `.assetsignore` hält `test/` (lokal mit
echten Beispiel-PDFs!), `desktop/`, README und Konfiguration aus der Auslieferung heraus.

Bei jedem Release hochzählen:

- `APP_VERSION` in `app.js` – sichtbare Versionsnummer in der Fußzeile
- `CACHE_VERSION` in `service-worker.js` – damit der Cache sicher erneuert wird
