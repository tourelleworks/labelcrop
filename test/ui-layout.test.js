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

test("Editor rechnet bei Größenänderung neu", function () {
  const app = source("app.js");
  assert.match(app, /function layoutCropStage\(\) \{/);
  assert.match(app, /window\.addEventListener\("resize", function \(\) \{\n    if \(dom\.cropEditor\.open && cropEdit\.entry !== null\) \{ layoutCropStage\(\); \}/);
});

test("Griffe sichtbar 24 px, Trefffläche 44 px", function () {
  assert.match(css, /\.crop-handle \{\n  position: absolute;\n  width: 24px;\n  height: 24px;/);
  assert.match(css, /\.crop-handle::after \{\n  content: "";\n  position: absolute;\n  inset: -12px;/);
});

test("Notch: viewport-fit und Abstände", function () {
  assert.match(source("index.html"), /<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">/);
  assert.match(css, /\.site-header \.inner \{\n  padding-top: max\(1rem, env\(safe-area-inset-top\)\);/);
  assert.match(css, /\.site-footer \.inner \{\n  padding-bottom: max\(1rem, env\(safe-area-inset-bottom\)\);/);
  assert.match(css, /\.results-bar \{\n  bottom: calc\(0\.5rem \+ env\(safe-area-inset-bottom\)\);/);
});

test("PC ab 64rem: Ablage links, Einstellungen rechts, Liste breit darunter", function () {
  const desk = block("@media (min-width: 64rem) {");
  assert.match(desk.body, /--max-width: 80rem;/);
  assert.match(desk.body, /"drop settings"/);
  assert.match(desk.body, /"results results"/);
  assert.match(desk.body, /\.dropzone \{ grid-area: drop; \}/);
  assert.match(desk.body, /\.settings \{ grid-area: settings; \}/);
});

test("Fingerbedienung 44 px und 16-px-Felder am Dateiende", function () {
  const touch = block("@media (max-width: 63.99rem), (pointer: coarse) {");
  assert.equal(css.slice(touch.end).trim(), "", "Touch-Block steht zuletzt");
  assert.match(touch.body, /\.btn,\n  \.btn\.link \{\n    min-height: 44px;/);
  assert.match(touch.body, /\.field select,\n  \.field input \{\n    font-size: 16px;\n    min-height: 44px;/);
  assert.match(touch.body, /\.home-link \{[^}]*min-height: 44px;/);
  assert.match(touch.body, /\.site-footer \.twf-link \{\n    min-height: 44px;/);
});

test("Version und Cache hochgezählt", function () {
  assert.match(source("app.js"), /const APP_VERSION = "0\.12\.0";/);
  assert.match(source("service-worker.js"), /const CACHE_VERSION = "labelcrop-v13";/);
});
