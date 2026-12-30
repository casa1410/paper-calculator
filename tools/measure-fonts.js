/**
 * Lee las fuentes instaladas en Windows y genera js/data/fonts.js.
 * Uso: npm run fonts
 *
 * Para añadir una fuente, agrega su nombre y su archivo a FONT_FILES.
 */
const fs = require('node:fs');
const path = require('node:path');

const FONTS_DIR = path.join(process.env.WINDIR || 'C:/Windows', 'Fonts');
const OUTPUT = path.join(__dirname, '..', 'js', 'data', 'fonts.js');

const FONT_FILES = {
  'Times New Roman': 'times.ttf',
  Arial: 'arial.ttf',
  Calibri: 'calibri.ttf',
  Cambria: 'cambria.ttc',
  Garamond: 'GARA.TTF',
  Georgia: 'georgia.ttf',
  'Courier New': 'cour.ttf',
  Verdana: 'verdana.ttf',
  Tahoma: 'tahoma.ttf',
  'Trebuchet MS': 'trebuc.ttf',
  'Bookman Old Style': 'BOOKOS.TTF',
  'Arial Narrow': 'ARIALN.TTF',
  'Palatino Linotype': 'pala.ttf',
  'Comic Sans MS': 'comic.ttf',
};

/** Caracteres medidos: ASCII, Latin-1 y puntuación tipográfica. */
function buildCharset() {
  let chars = '';
  for (let code = 32; code < 127; code++) chars += String.fromCharCode(code);
  for (let code = 161; code < 256; code++) {
    if (code !== 173) chars += String.fromCharCode(code); // 173: guion opcional, invisible
  }
  return chars + '–—‘’“”…•';
}

function readTables(buffer) {
  const isCollection = buffer.toString('latin1', 0, 4) === 'ttcf';
  const start = isCollection ? buffer.readUInt32BE(12) : 0;
  const tables = {};
  for (let i = 0; i < buffer.readUInt16BE(start + 4); i++) {
    const record = start + 12 + i * 16;
    tables[buffer.toString('latin1', record, record + 4)] = buffer.readUInt32BE(record + 8);
  }
  return tables;
}

/** Devuelve una función que traduce código Unicode a glifo (tabla cmap, formato 4). */
function glyphFinder(buffer, cmap) {
  let table;
  for (let i = 0; i < buffer.readUInt16BE(cmap + 2); i++) {
    const record = cmap + 4 + i * 8;
    if (buffer.readUInt16BE(record) === 3 && buffer.readUInt16BE(record + 2) === 1) {
      table = cmap + buffer.readUInt32BE(record + 4);
    }
  }
  if (table === undefined || buffer.readUInt16BE(table) !== 4) {
    throw new Error('La fuente no tiene una tabla cmap Unicode de formato 4');
  }
  const segments = buffer.readUInt16BE(table + 6) / 2;
  const ends = table + 14;
  const starts = ends + segments * 2 + 2;
  const deltas = starts + segments * 2;
  const offsets = deltas + segments * 2;

  return (code) => {
    for (let i = 0; i < segments; i++) {
      if (code > buffer.readUInt16BE(ends + i * 2)) continue;
      const first = buffer.readUInt16BE(starts + i * 2);
      if (code < first) return 0;
      const delta = buffer.readUInt16BE(deltas + i * 2);
      const offset = buffer.readUInt16BE(offsets + i * 2);
      if (!offset) return (code + delta) & 0xffff;
      const glyph = buffer.readUInt16BE(offsets + i * 2 + offset + (code - first) * 2);
      return glyph ? (glyph + delta) & 0xffff : 0;
    }
    return 0;
  };
}

function measure(file, chars) {
  const buffer = fs.readFileSync(file);
  const tables = readTables(buffer);
  const unitsPerEm = buffer.readUInt16BE(tables.head + 18);
  const metricCount = buffer.readUInt16BE(tables.hhea + 34);
  const findGlyph = glyphFinder(buffer, tables.cmap);

  const widths = [...chars].map((char) => {
    const index = Math.min(findGlyph(char.charCodeAt(0)), metricCount - 1);
    return Math.round((buffer.readUInt16BE(tables.hmtx + 4 * index) / unitsPerEm) * 1000);
  });

  // Altura de línea como la calcula Windows, que es la que usa Word.
  const winHeight =
    buffer.readUInt16BE(tables['OS/2'] + 74) + buffer.readUInt16BE(tables['OS/2'] + 76);
  const hheaHeight = buffer.readInt16BE(tables.hhea + 4) - buffer.readInt16BE(tables.hhea + 6);
  const lineGap = buffer.readInt16BE(tables.hhea + 8);
  const externalLeading = Math.max(0, lineGap - (winHeight - hheaHeight));

  return {
    lineHeight: Number(((winHeight + externalLeading) / unitsPerEm).toFixed(4)),
    ascent: Number((buffer.readUInt16BE(tables['OS/2'] + 74) / unitsPerEm).toFixed(3)),
    widths: widths.every((width) => width === widths[0]) ? widths[0] : widths,
  };
}

function main() {
  const chars = buildCharset();
  const missing = Object.values(FONT_FILES).filter(
    (file) => !fs.existsSync(path.join(FONTS_DIR, file)),
  );
  if (missing.length) throw new Error(`Faltan fuentes en ${FONTS_DIR}: ${missing.join(', ')}`);

  const entries = Object.entries(FONT_FILES).map(([name, file]) => {
    const { lineHeight, ascent, widths } = measure(path.join(FONTS_DIR, file), chars);
    return `  ${JSON.stringify(name)}: { lineHeight: ${lineHeight}, ascent: ${ascent}, widths: ${JSON.stringify(widths)} },`;
  });

  fs.writeFileSync(
    OUTPUT,
    `/**
 * Medidas de cada fuente. Generado con tools/measure-fonts.js: no editar a mano.
 *   lineHeight: altura de una línea sencilla, en proporción al tamaño de letra.
 *   ascent:     distancia del borde superior de la línea a la línea base.
 *   widths:     ancho de cada carácter de FONT_CHARS, en milésimas del tamaño.
 *               Es un solo número si todos los caracteres miden lo mismo.
 */
window.PaperCalc = window.PaperCalc || {};

PaperCalc.FONT_CHARS = ${JSON.stringify(chars)};

PaperCalc.FONTS = {
${entries.join('\n')}
};
`,
  );
  console.log(`${entries.length} fuentes guardadas en ${OUTPUT}`);
}

main();
