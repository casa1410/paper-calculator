/**
 * Motor de cálculo: reparte el texto en líneas, columnas y páginas.
 * No toca el DOM. Todas las medidas están en puntos (1 pt = 1/72 de pulgada).
 */
window.PaperCalc = window.PaperCalc || {};

(() => {
  const COLUMN_GAP = 35.4; // 1,25 cm, el valor de Word
  const TOLERANCE = 0.01; // absorbe errores de redondeo

  // Largo de cada párrafo estimado respecto a la media, para que no sean todos iguales.
  const PARAGRAPH_VARIATION = [0.5, 1.3, 0.8, 1.6, 0.7, 1.1];

  /** Crea las funciones que miden caracteres y palabras con una fuente y un tamaño. */
  function createMeasurer(font, size) {
    const scale = size / 1000;
    const monospaced = typeof font.widths === 'number';
    const table = new Map();
    if (!monospaced) font.widths.forEach((width, i) => table.set(PaperCalc.FONT_CHARS[i], width));
    const fallback = monospaced ? font.widths : table.get('n');
    const cache = new Map();

    const charWidth = (char) => (table.get(char) ?? fallback) * scale;
    const wordWidth = (word) => {
      let width = cache.get(word);
      if (width === undefined) {
        width = 0;
        for (const char of word) width += charWidth(char);
        cache.set(word, width);
      }
      return width;
    };
    return { charWidth, wordWidth };
  }

  /** Separa un texto real en párrafos de palabras. Una línea en blanco es un párrafo vacío. */
  function splitText(text) {
    return text
      .replace(/\r\n?/g, '\n')
      .replace(/\n+$/, '')
      .split('\n')
      .map((paragraph) => paragraph.trim())
      .map((paragraph) => (paragraph ? paragraph.split(/\s+/) : []));
  }

  /** Genera párrafos de ejemplo hasta sumar la cantidad de palabras pedida. */
  function generateParagraphs(wordCount, averageLength, language) {
    const sample = PaperCalc.SAMPLES[language].split(' ');
    const paragraphs = [];
    let total = 0;
    while (total < wordCount) {
      const variation = PARAGRAPH_VARIATION[paragraphs.length % PARAGRAPH_VARIATION.length];
      const length = Math.min(
        wordCount - total,
        Math.max(1, Math.round(averageLength * variation)),
      );
      const start = total;
      paragraphs.push(Array.from({ length }, (_, i) => sample[(start + i) % sample.length]));
      total += length;
    }
    return paragraphs;
  }

  /** Parte un párrafo en líneas que caben en `maxWidth`. */
  function breakLines(words, { maxWidth, indent, measurer }) {
    const { charWidth, wordWidth } = measurer;
    const space = charWidth(' ');
    const lines = [];
    let current = [];
    let start = indent;
    let x = indent;

    const endLine = () => {
      lines.push({ words: current, x: start, width: x - start });
      current = [];
      start = 0;
      x = 0;
    };

    for (const word of words) {
      const width = wordWidth(word);
      if (current.length && x + space + width > maxWidth + TOLERANCE) endLine();
      if (current.length) x += space;

      if (x + width <= maxWidth + TOLERANCE) {
        current.push(word);
        x += width;
        continue;
      }
      // La palabra no cabe ni en una línea entera: se corta por caracteres.
      let part = '';
      for (const char of word) {
        if (part && x + charWidth(char) > maxWidth) {
          current.push(part);
          endLine();
          part = '';
        }
        part += char;
        x += charWidth(char);
      }
      current.push(part);
    }
    endLine();
    return lines;
  }

  /** Lleva la posición de escritura y guarda lo que cae en la primera página. */
  class PageFlow {
    constructor({ options, columnWidth, height, lineHeight, gap }) {
      Object.assign(this, { options, columnWidth, height, lineHeight, gap });
      this.column = 0;
      this.y = 0;
      this.lines = [];
      this.blocks = [];
    }

    get pageCount() {
      return Math.floor(this.column / this.options.columns) + 1;
    }

    get onFirstPage() {
      return this.column < this.options.columns;
    }

    get columnLeft() {
      return this.options.marginLeft + this.column * (this.columnWidth + this.gap);
    }

    nextColumn() {
      this.column++;
      this.y = 0;
    }

    nextPage() {
      if (this.y === 0 && this.column % this.options.columns === 0) return;
      this.column = this.pageCount * this.options.columns;
      this.y = 0;
    }

    /** Reserva espacio y devuelve su posición vertical dentro de la página. */
    reserve(height) {
      if (this.y > 0 && this.y + height > this.height + TOLERANCE) this.nextColumn();
      const top = this.options.marginTop + this.y;
      this.y += height;
      return top;
    }

    addLine({ words, x, width }) {
      const top = this.reserve(this.lineHeight);
      if (this.onFirstPage) this.lines.push({ words, width, x: this.columnLeft + x, y: top });
    }

    /** Como Word, no deja sola la primera ni la última línea de un párrafo. */
    addParagraph(lines) {
      let next = 0;
      while (next < lines.length) {
        const left = lines.length - next;
        const room = Math.max(0, Math.floor((this.height + TOLERANCE - this.y) / this.lineHeight));
        let take = Math.min(left, room);

        if (lines.length > 1 && take < left) {
          const leavesLastAlone = left - take === 1;
          if (leavesLastAlone && (take > 1 || this.y > 0)) take--;
          const leavesFirstAlone = next === 0 && take === 1;
          if (leavesFirstAlone && this.y > 0) take = 0;
        }
        if (take === 0) {
          if (this.y > 0) {
            this.nextColumn();
            continue;
          }
          take = 1;
        }
        for (const line of lines.slice(next, next + take)) this.addLine(line);
        next += take;
        if (next < lines.length) this.nextColumn();
      }
      this.y += this.options.spaceAfter;
    }

    addHeading(lineCount) {
      for (let i = 0; i < lineCount; i++) {
        const top = this.reserve(this.lineHeight);
        if (i === 0 && this.onFirstPage) {
          this.blocks.push({
            x: this.columnLeft,
            y: top + this.lineHeight * 0.2,
            width: this.columnWidth * 0.45,
            height: this.lineHeight * 0.6,
          });
        }
      }
    }

    addImage(height) {
      const top = this.reserve(height);
      if (this.onFirstPage) {
        this.blocks.push({
          x: this.columnLeft,
          y: top + 2,
          width: this.columnWidth,
          height: height - 4,
        });
      }
    }
  }

  function findProblem(options, columnWidth, height, lineHeight) {
    if (!(columnWidth >= options.fontSize * 2)) {
      return 'Los márgenes o las columnas no dejan ancho para el texto. Redúcelos o elige un papel mayor.';
    }
    if (!(height >= lineHeight)) {
      return 'No cabe ni una línea en la página. Reduce los márgenes, la letra o el interlineado.';
    }
    if (options.indent >= columnWidth - options.fontSize) {
      return 'La sangría es más ancha que el espacio para el texto. Redúcela.';
    }
    return null;
  }

  /**
   * Calcula las páginas de un documento.
   *
   * @param {object} options
   * @param {string|null} options.text  Texto real, o null para estimar con wordCount.
   * @param {number} options.wordCount
   * @param {number} options.paragraphLength  Palabras por párrafo, de media.
   * @param {'es'|'en'} options.language
   * @param {string} options.font  Clave de PaperCalc.FONTS.
   * @param {number} options.fontSize
   * @param {number} options.lineSpacing  1 = sencillo.
   * @param {number} options.spaceAfter
   * @param {number} options.indent
   * @param {number} options.pageWidth
   * @param {number} options.pageHeight
   * @param {number} options.marginTop
   * @param {number} options.marginBottom
   * @param {number} options.marginLeft
   * @param {number} options.marginRight
   * @param {number} options.columns
   * @param {number} options.chapters
   * @param {boolean} options.chapterOnNewPage
   * @param {number} options.headingLines
   * @param {number} options.images
   * @param {number} options.imageSize  Fracción de la altura útil de la página.
   * @returns {{error: string}|{pages: number, words: number, linesPerPage: number,
   *   lineHeight: number, firstPage: {lines: object[], blocks: object[]}}}
   */
  PaperCalc.calculateLayout = function calculateLayout(options) {
    const font = PaperCalc.FONTS[options.font];
    const { columns, chapters, images } = options;
    const lineHeight = font.lineHeight * options.fontSize * options.lineSpacing;
    const gap = columns > 1 ? COLUMN_GAP : 0;
    const textWidth = options.pageWidth - options.marginLeft - options.marginRight;
    const columnWidth = (textWidth - gap * (columns - 1)) / columns;
    const height = options.pageHeight - options.marginTop - options.marginBottom;

    const error = findProblem(options, columnWidth, height, lineHeight);
    if (error) return { error };

    const paragraphs =
      options.text === null
        ? generateParagraphs(options.wordCount, options.paragraphLength, options.language)
        : splitText(options.text);
    const words = paragraphs.reduce((sum, paragraph) => sum + paragraph.length, 0);

    const measurer = createMeasurer(font, options.fontSize);
    const flow = new PageFlow({ options, columnWidth, height, lineHeight, gap });
    let wordsDone = 0;
    let chaptersDone = 0;
    let imagesDone = 0;

    const startChapter = () => {
      if (chaptersDone > 0 && options.chapterOnNewPage) flow.nextPage();
      flow.addHeading(options.headingLines);
      chaptersDone++;
    };
    const insertImage = () => {
      flow.addImage(height * options.imageSize);
      imagesDone++;
    };

    for (const paragraph of paragraphs) {
      // Cada capítulo empieza en el párrafo más cercano a su parte proporcional.
      const middle = wordsDone + paragraph.length / 2;
      while (chaptersDone < chapters && middle >= (chaptersDone * words) / chapters) startChapter();

      flow.addParagraph(
        breakLines(paragraph, { maxWidth: columnWidth, indent: options.indent, measurer }),
      );
      wordsDone += paragraph.length;

      while (imagesDone < images && wordsDone >= ((imagesDone + 1) * words) / (images + 1))
        insertImage();
    }
    while (chaptersDone < chapters) startChapter();
    while (imagesDone < images) insertImage();

    const isEmpty = !words && !images && !chapters;
    return {
      pages: isEmpty ? 0 : flow.pageCount,
      words,
      linesPerPage: Math.floor((height + TOLERANCE) / lineHeight) * columns,
      lineHeight,
      firstPage: { lines: flow.lines, blocks: flow.blocks },
    };
  };
})();
