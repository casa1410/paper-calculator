const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Carga los scripts como lo hace el navegador, con un `window` simulado.
const context = vm.createContext({});
context.window = context;
for (const file of ['data/fonts', 'data/samples', 'core/layout']) {
  const filename = path.join(__dirname, '..', 'js', `${file}.js`);
  vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
}
const { calculateLayout } = context.PaperCalc;

const cm = (value) => (value * 72) / 2.54;
const BASE = {
  text: null,
  wordCount: 5000,
  language: 'es',
  paragraphLength: 90,
  font: 'Arial',
  fontSize: 12,
  lineSpacing: 1.5,
  spaceAfter: 8,
  indent: 0,
  pageWidth: 612,
  pageHeight: 792,
  marginTop: 72,
  marginBottom: 72,
  marginLeft: 72,
  marginRight: 72,
  columns: 1,
  chapters: 0,
  chapterOnNewPage: true,
  headingLines: 3,
  images: 0,
  imageSize: 0.5,
};
const pages = (changes) => calculateLayout({ ...BASE, ...changes }).pages;

// Páginas que dio Microsoft Word 16 con el mismo texto y formato.
// [fuente, pt, interlineado, tras párrafo, sangría, ancho, alto, margen (cm), palabras, por párrafo, páginas]
const WORD_RESULTS = [
  ['Times New Roman', 12, 2, 0, 1.27, 21.59, 27.94, 2.54, 20000, 90, 62],
  ['Calibri', 11, 1.15, 8, 0, 21.59, 27.94, 2.54, 20000, 90, 35],
  ['Arial', 12, 1.5, 8, 0, 21, 29.7, 2.54, 20000, 50, 55],
  ['Garamond', 11.5, 1.15, 0, 0.5, 14, 21, 2, 30000, 50, 105],
  ['Georgia', 11, 1, 6, 0, 14.8, 21, 1.5, 20000, 25, 65],
  ['Courier New', 12, 2, 0, 1.27, 21.59, 27.94, 2.54, 20000, 90, 89],
  ['Verdana', 10, 1.5, 10, 0, 21, 29.7, 2, 20000, 160, 37],
  ['Cambria', 12, 1.15, 8, 0, 21.59, 27.94, 2.54, 20000, 90, 40],
  ['Palatino Linotype', 11, 1.15, 0, 0.5, 15.24, 22.86, 2, 20000, 90, 67],
];

for (const [
  font,
  fontSize,
  lineSpacing,
  spaceAfter,
  indent,
  width,
  height,
  margin,
  wordCount,
  paragraphLength,
  expected,
] of WORD_RESULTS) {
  test(`${font} se aleja como mucho un 3 % de Word`, () => {
    const result = pages({
      font,
      fontSize,
      lineSpacing,
      spaceAfter,
      wordCount,
      paragraphLength,
      indent: cm(indent),
      pageWidth: cm(width),
      pageHeight: cm(height),
      marginTop: cm(margin),
      marginBottom: cm(margin),
      marginLeft: cm(margin),
      marginRight: cm(margin),
    });
    assert.ok(
      Math.abs(result - expected) / expected <= 0.03,
      `calculadora ${result}, Word ${expected}`,
    );
  });
}

test('un texto vacío ocupa cero páginas', () => {
  assert.equal(pages({ text: '' }), 0);
});

test('cuenta las palabras del texto pegado', () => {
  assert.equal(calculateLayout({ ...BASE, text: 'Uno dos\n\ntres  cuatro\n' }).words, 4);
});

test('más letra o más interlineado nunca reduce las páginas', () => {
  assert.ok(pages({ fontSize: 14 }) > pages({}));
  assert.ok(pages({ lineSpacing: 2 }) > pages({}));
});

test('los capítulos en página nueva ocupan más que seguidos', () => {
  assert.ok(pages({ chapters: 10 }) > pages({ chapters: 10, chapterOnNewPage: false }));
});

test('cuatro imágenes de página completa suman al menos cuatro páginas', () => {
  assert.ok(pages({ images: 4, imageSize: 1 }) >= pages({}) + 4);
});

test('una palabra más larga que la línea se corta', () => {
  const { firstPage } = calculateLayout({ ...BASE, text: 'a'.repeat(500) });
  assert.ok(firstPage.lines.length > 1);
  assert.equal(firstPage.lines.map((line) => line.words.join('')).join('').length, 500);
});

test('avisa si los márgenes no dejan espacio', () => {
  assert.match(calculateLayout({ ...BASE, marginLeft: 300, marginRight: 300 }).error, /márgenes/);
  assert.match(calculateLayout({ ...BASE, marginTop: 390, marginBottom: 390 }).error, /línea/);
});
