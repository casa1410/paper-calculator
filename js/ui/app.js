/** Conecta el formulario con el cálculo y muestra el resultado. */
window.PaperCalc = window.PaperCalc || {};

(() => {
  const POINTS_PER_CM = 72 / 2.54;
  const ESTIMATE_MARGIN = 0.05; // rango que se muestra al estimar por cantidad de palabras
  const FORMAT_FIELDS = [
    'font',
    'size',
    'spacing',
    'custom',
    'after',
    'indent',
    'paper',
    'pw',
    'ph',
    'orient',
    'cols',
    'mt',
    'mb',
    'ml',
    'mr',
  ];

  const byId = (id) => document.getElementById(id);
  const form = byId('f');
  const formatter = new Intl.NumberFormat('es', { useGrouping: 'always' });
  const format = (number) => formatter.format(number);
  const setText = (id, text) => {
    byId(id).textContent = text;
  };

  const number = (id) => Number(byId(id).value);
  const integer = (id) => Math.round(number(id));
  const points = (id) => number(id) * POINTS_PER_CM;
  const isPasteMode = () => form.elements.mode.value === 'paste';

  function fillFonts() {
    for (const name of Object.keys(PaperCalc.FONTS)) byId('font').add(new Option(name, name));
  }

  function applyPreset(preset) {
    for (const [id, value] of Object.entries(preset)) byId(id).value = value;
    byId('orient').value = 'p';
    byId('cols').value = '1';
  }

  function toggleFields() {
    byId('countBox').hidden = isPasteMode();
    byId('pasteBox').hidden = !isPasteMode();
    byId('customBox').hidden = byId('spacing').value !== 'custom';
    const customPaper = byId('paper').value === 'custom';
    for (const field of document.querySelectorAll('.pc')) field.hidden = !customPaper;
  }

  /** Marca el primer número visible fuera de rango y devuelve su mensaje de error. */
  function validate() {
    const inputs = [...form.elements].filter((element) => element.type === 'number');
    const invalid = inputs.find((input) => {
      if (input.closest('[hidden]')) return false;
      const value = Number(input.value);
      return input.value === '' || value < Number(input.min) || value > Number(input.max);
    });
    for (const input of inputs) {
      if (input === invalid) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }
    if (!invalid) return null;
    const label = invalid.closest('label').firstChild.textContent.trim();
    return `Revisa «${label}»: escribe un número entre ${format(invalid.min)} y ${format(invalid.max)}.`;
  }

  function readPageSize() {
    const paper = byId('paper').value;
    const [width, height] =
      paper === 'custom' ? [number('pw'), number('ph')] : paper.split('x').map(Number);
    const landscape = byId('orient').value === 'l';
    return {
      pageWidth: (landscape ? height : width) * POINTS_PER_CM,
      pageHeight: (landscape ? width : height) * POINTS_PER_CM,
    };
  }

  function readOptions() {
    return {
      text: isPasteMode() ? byId('text').value : null,
      wordCount: integer('words'),
      language: byId('lang').value,
      paragraphLength: number('para'),
      font: byId('font').value,
      fontSize: number('size'),
      lineSpacing: byId('spacing').value === 'custom' ? number('custom') : number('spacing'),
      spaceAfter: number('after'),
      indent: points('indent'),
      ...readPageSize(),
      marginTop: points('mt'),
      marginBottom: points('mb'),
      marginLeft: points('ml'),
      marginRight: points('mr'),
      columns: number('cols'),
      chapters: integer('chapters'),
      chapterOnNewPage: byId('newpage').value === '1',
      headingLines: integer('head'),
      images: integer('images'),
      imageSize: number('imgsize'),
    };
  }

  function showError(message) {
    byId('error').hidden = false;
    setText('error', message);
    for (const id of ['pages', 'wpp', 'lpp', 'total', 'leaves']) setText(id, '–');
    setText('unit', 'páginas');
    setText('range', '');
    setText('cap', '');
    setText('bar', 'Hay un dato por revisar');
    byId('svg').replaceChildren();
  }

  function describePrecision(layout, extraPages) {
    if (isPasteMode()) {
      return layout.words
        ? 'Calculado con tu texto exacto.'
        : 'Pega tu texto para ver el resultado.';
    }
    const low = Math.max(1, Math.round(layout.pages * (1 - ESTIMATE_MARGIN))) + extraPages;
    const high = Math.ceil(layout.pages * (1 + ESTIMATE_MARGIN)) + extraPages;
    return `Según tu vocabulario y tus párrafos, lo normal es entre ${format(low)} y ${format(high)}.`;
  }

  function showResult(options, layout) {
    const extraPages = integer('extra');
    const total = layout.pages + extraPages;
    const unit = total === 1 ? 'página' : 'páginas';

    byId('error').hidden = true;
    setText('error', '');
    setText('pages', format(total));
    setText('unit', unit);
    setText('range', describePrecision(layout, extraPages));
    setText('wpp', layout.pages ? format(Math.round(layout.words / layout.pages)) : '–');
    setText('lpp', format(layout.linesPerPage));
    setText('total', format(layout.words));
    setText('leaves', format(Math.ceil(total / 2)));
    setText(
      'cap',
      isPasteMode()
        ? 'Así quedaría la primera página de texto.'
        : 'Así quedaría la primera página, con un texto de ejemplo.',
    );

    const count = document.createElement('b');
    count.textContent = format(total);
    byId('bar').replaceChildren(count, ` ${unit} · ver detalle`);

    PaperCalc.renderPreview(byId('svg'), options, layout);
  }

  function update() {
    toggleFields();
    const problem = validate();
    if (problem) return showError(problem);

    const options = readOptions();
    const layout = PaperCalc.calculateLayout(options);
    if (layout.error) return showError(layout.error);
    showResult(options, layout);
  }

  let pendingFrame;
  function scheduleUpdate() {
    cancelAnimationFrame(pendingFrame);
    pendingFrame = requestAnimationFrame(update);
  }

  form.addEventListener('input', ({ target }) => {
    if (target.id === 'preset') {
      if (target.value) applyPreset(PaperCalc.PRESETS[target.value]);
    } else if (FORMAT_FIELDS.includes(target.id)) {
      byId('preset').value = ''; // el formato ya no coincide con el elegido
    }
    scheduleUpdate();
  });
  form.addEventListener('submit', (event) => event.preventDefault());

  fillFonts();
  update();
})();
