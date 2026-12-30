/** Dibuja en SVG la primera página de texto, a escala. */
window.PaperCalc = window.PaperCalc || {};

(() => {
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PADDING = 6;
  const MAX_LINES = 400; // evita dibujar de más con letra diminuta en papel enorme

  function createElement(name, attributes, text) {
    const element = document.createElementNS(SVG_NS, name);
    for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, value);
    if (text !== undefined) element.textContent = text;
    return element;
  }

  PaperCalc.renderPreview = function renderPreview(svg, options, layout) {
    const { pageWidth, pageHeight, marginLeft, marginTop, fontSize, lineSpacing } = options;
    const { lines, blocks } = layout.firstPage;

    svg.setAttribute(
      'viewBox',
      [-PADDING, -PADDING, pageWidth + PADDING * 2, pageHeight + PADDING * 2].join(' '),
    );
    svg.replaceChildren(
      createElement('rect', { class: 'sheet-paper', width: pageWidth, height: pageHeight }),
      createElement('rect', {
        class: 'sheet-margins',
        x: marginLeft,
        y: marginTop,
        width: pageWidth - marginLeft - options.marginRight,
        height: pageHeight - marginTop - options.marginBottom,
      }),
      ...blocks.map(({ x, y, width, height }) =>
        createElement('rect', { class: 'sheet-block', x, y, width, height: Math.max(1, height) }),
      ),
    );

    // El espacio extra del interlineado queda por encima del texto.
    const extraLeading = layout.lineHeight - layout.lineHeight / lineSpacing;
    const baseline = PaperCalc.FONTS[options.font].ascent * fontSize + extraLeading;
    const group = createElement('g', {
      class: 'sheet-text',
      'font-family': `"${options.font}", serif`,
      'font-size': fontSize,
    });
    for (const line of lines.slice(0, MAX_LINES)) {
      if (!line.words.length) continue;
      // textLength ajusta el ancho aunque la fuente no esté instalada.
      group.append(
        createElement(
          'text',
          {
            x: line.x,
            y: line.y + baseline,
            textLength: Math.max(0.1, line.width),
            lengthAdjust: 'spacingAndGlyphs',
          },
          line.words.join(' '),
        ),
      );
    }
    svg.append(group);
  };
})();
