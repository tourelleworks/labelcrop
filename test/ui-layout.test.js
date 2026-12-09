// ============================================================
// LabelCrop – test/ui-layout.test.js
//
// Prüft das Seitenlayout am PC und am Handy (0.12): Größe der
// Seitenansicht im Ausschnitt-Editor, die CSS-Blöcke für PC,
// Notch und Fingerbedienung, Versionsnummern.
//
// Aufruf (Node ≥ 20, keine Abhängigkeiten):
//   node --test test/*.test.js
// ============================================================

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const LabelCrop = require("../cropper.js");

function source(file) {
  return fs.readFileSync(path.join(__dirname, "..", file), "utf8").replace(/\r\n/g, "\n");
}
const css = source("style.css");

// Liefert Inhalt, Anfang und Ende eines @media-Blocks (Klammern gezählt).
function block(head) {
  const start = css.indexOf(head);
  assert.ok(start >= 0, "Block fehlt: " + head);
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === "{") { depth++; }
    if (css[i] === "}") {
      depth--;
      if (depth === 0) { return { body: css.slice(start, i + 1), start: start, end: i + 1 }; }
    }
  }
  throw new Error("Block nicht geschlossen: " + head);
}

// A4 in mm
const A4W = 210;
const A4H = 297;

test("Editor: Seite wächst mit der Fensterhöhe und passt ganz hinein", function () {
  const at900 = LabelCrop.editorStageWidth(1440, 900, A4W, A4H);
  const at1080 = LabelCrop.editorStageWidth(1920, 1080, A4W, A4H);
  const at768 = LabelCrop.editorStageWidth(1024, 768, A4W, A4H);
  assert.ok(at1080 > at900 && at900 > at768, at768 + " < " + at900 + " < " + at1080);
  // Ganze Seite sichtbar: Höhe der Seite plus Rand höchstens so hoch wie das Fenster.
  for (const [w, h] of [[1440, 900], [1920, 1080], [1024, 768]]) {
    const width = LabelCrop.editorStageWidth(w, h, A4W, A4H);
    assert.ok(width * A4H / A4W + 190 <= h + 1, w + "×" + h);
  }
});

test("Editor: neben der Seite bleibt Platz für Ergebnis und Felder", function () {
  // Sehr hohes, schmales Fenster: die Breite begrenzt, die Spalte daneben behält 260 px.
  const width = LabelCrop.editorStageWidth(900, 3000, A4W, A4H);
  assert.equal(width, 900 - 80 - 260 - 20);
});

test("Editor: am Handy so breit wie möglich, nie unter 240 px", function () {
  assert.equal(LabelCrop.editorStageWidth(375, 812, A4W, A4H), 295);
  assert.equal(LabelCrop.editorStageWidth(320, 568, A4W, A4H), 240);
  // Quer: sehr flach, aber noch greifbar (der Dialog scrollt dann).
  assert.equal(LabelCrop.editorStageWidth(812, 375, A4W, A4H), 240);
});

test("Editor: kein Sprung auf die Mindestbreite knapp über der Zwei-Spalten-Grenze", function () {
  // 700 px breit, sehr hoch: daneben blieben nur 340 px, also Felder darunter, Seite 620 px.
  assert.equal(LabelCrop.editorStageWidth(700, 3000, A4W, A4H), 620);
  // Ab 360 px Seite daneben.
  assert.equal(LabelCrop.editorStageWidth(720, 3000, A4W, A4H), 360);
});

test("Editor: Rechenwerte passen zum CSS (Spalte daneben, Abstand, Dialog)", function () {
  // Spalte mit Ergebnis und Feldern: CSS-Mindestbreite 14rem = 224 px, gerechnet werden 260.
  assert.match(css, /\.crop-side \{\n  flex: 1 1 15rem;\n  min-width: 14rem;/);
  assert.match(css, /\.crop-layout \{\n  display: flex;\n  gap: 1\.25rem;/);
  assert.match(css, /max-height: calc\(100dvh - 2rem - env\(safe-area-inset-top\) - env\(safe-area-inset-bottom\)\);/);
  // Seite + Rand + Abstand + Spalte passen bei den üblichen PC-Größen neben­einander ins Fenster.
  for (const [w, h] of [[1024, 768], [1440, 900], [1920, 1080]]) {
    const stage = LabelCrop.editorStageWidth(w, h, A4W, A4H);
    assert.ok(stage + 2 + 20 + 224 + 74 <= w - 32, w + "×" + h);
  }
  // Zahlenfelder dürfen schrumpfen, sonst standen sie bei 320 px seitlich über.
  assert.match(css, /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
});

test("Editor rechnet bei Größenänderung neu, aber nicht beim Tippen", function () {
  const app = source("app.js");
  assert.match(app, /function layoutCropStage\(\) \{/);
  assert.match(app, /window\.addEventListener\("resize", function \(\) \{/);
  // Bildschirmtastatur: Feld im Editor hat den Fokus → nichts tun.
  assert.match(app, /dom\.cropEditor\.contains\(focused\) && \(focused\.tagName === "INPUT"/);
  // Gleiche Breite → nichts neu zeichnen.
  assert.match(app, /if \(dom\.cropStage\.style\.width === next \+ "px"\) \{ return; \}/);
});

test("Griffe sichtbar 24 px, Trefffläche 44 px, Ecken obenauf, kleiner Rahmen nur mit Ecken", function () {
  assert.match(css, /\.crop-handle \{\n  position: absolute;\n  width: 24px;\n  height: 24px;/);
  assert.match(css, /\.crop-handle::after \{\n  content: "";\n  position: absolute;\n  inset: -12px;/);
  const html = source("index.html");
  assert.ok(html.indexOf('data-handle="w"') < html.indexOf('data-handle="nw"'), "Ecken nach den Kanten");
  assert.match(source("app.js"), /dom\.cropRect\.classList\.toggle\("small", Math\.min\(width, height\) \* k < CROP_SMALL_RECT_PX\);/);
  assert.match(css, /\.crop-rect\.small \.crop-handle::after \{\n  inset: -6px;/);
  // Abdunkeln in eigener beschnittener Ebene, die Bühne schneidet Griffe am Rand nicht ab.
  assert.match(css, /\.crop-shade \{\n  position: absolute;\n  inset: 0;\n  overflow: hidden;/);
  assert.doesNotMatch(css, /\.crop-stage \{[^}]*overflow: hidden/);
});

test("Notch: viewport-fit und Abstände", function () {
  assert.match(source("index.html"), /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.match(css, /\.site-header \.inner \{\n  padding-top: max\(1rem, env\(safe-area-inset-top\)\);/);
  assert.match(css, /\.site-footer \.inner \{\n  padding-bottom: max\(1rem, env\(safe-area-inset-bottom\)\);/);
  assert.match(css, /\.results-bar \{\n  bottom: calc\(0\.5rem \+ env\(safe-area-inset-bottom\)\);/);
});

test("PC: Anordnung wie vor 0.12 (eine Spalte), Ablagefläche groß", function () {
  // Gewünscht: keine zwei Spalten am PC, die Seite bleibt 64rem breit.
  assert.ok(!css.includes("@media (min-width: 64rem)"));
  assert.ok(!css.includes("grid-template-areas"));
  assert.match(css, /--max-width: 64rem;/);
  assert.match(css, /\.dropzone \{[^}]*min-height: 22rem;/);
  // Auch eingerichtet bleibt die Fläche so groß (früher kleiner).
  assert.ok(!/\nbody\.settings-done \.dropzone \{\n  min-height/.test(css));
  assert.match(css, /min-height: 12rem;/);
});

test("Fingerbedienung 44 px und 16-px-Felder am Dateiende", function () {
  const touch = block("@media (max-width: 63.99rem), (pointer: coarse) {");
  assert.equal(css.slice(touch.end).trim(), "", "Touch-Block steht zuletzt");
  assert.match(touch.body, /\.btn,\n  \.btn\.link \{\n    min-height: 44px;/);
  assert.match(touch.body, /\.field select,\n  \.field input \{\n    font-size: 16px;\n    min-height: 44px;/);
  assert.match(touch.body, /\.home-link \{[^}]*min-height: 44px;/);
  assert.match(touch.body, /\.site-footer \.twf-link,\n  \.footer-nav a \{[^}]*min-height: 44px;/);
});

test("Fußzeile: links Version und Fehler melden, rechts Kontakt und Rechtliches; kein Name", function () {
  const html = source("index.html");
  const header = html.slice(html.indexOf('<header class="site-header">'), html.indexOf("</header>"));
  assert.ok(!header.includes("data-fehler-melden"));
  const footer = html.slice(html.indexOf('<footer class="site-footer">'), html.indexOf("</footer>"));
  assert.match(footer, /id="pwa-status"[\s\S]*<nav class="footer-nav"/);
  assert.match(footer, /href="mailto:kontakt@tourelleworks\.de"/);
  assert.match(footer, /href="https:\/\/tourelleworks\.de\/impressum\.html">Impressum/);
  assert.match(footer, /href="https:\/\/tourelleworks\.de\/datenschutz\.html">Datenschutz/);
  assert.match(footer, /data-fehler-melden="1"/);
  assert.ok(!/Latour|Aufrufe/.test(html));
  assert.match(footer, /<div class="footer-app">\s*<span id="pwa-status">[^<]*<\/span>\s*<button type="button" class="twf-link" data-fehler-melden="1">Fehler melden<\/button>\s*<\/div>\s*<nav class="footer-nav"/);
  assert.ok(!css.includes("grid-template-columns: 1fr auto 1fr"));
});

test("Version und Cache hochgezählt", function () {
  assert.match(source("app.js"), /const APP_VERSION = "0.12.6";/);
  assert.match(source("service-worker.js"), /const CACHE_VERSION = "labelcrop-v19";/);
  // Gewünscht: kein Datenschutz-Satz mehr in der Fußzeile.
  assert.ok(!source("index.html").includes("bleiben auf diesem Gerät"));
});

test("Einstellungen-Karte hat oben eine sichtbare Überschrift", function () {
  assert.match(source("index.html"), /<section class="card settings" aria-labelledby="settings-title">\s*<div class="settings-line">\s*<h2 id="settings-title" class="settings-title">.*Einstellungen<\/h2>/);
  assert.match(css, /\.settings-title \{/);
});
