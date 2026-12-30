/**
 * Formatos conocidos. Las claves son los id de los campos del formulario.
 * Medidas en centímetros, salvo el tamaño de letra y el espacio tras párrafo (puntos).
 */
window.PaperCalc = window.PaperCalc || {};

PaperCalc.PRESETS = {
  word: {
    font: 'Calibri',
    size: 11,
    spacing: '1.15',
    after: 8,
    indent: 0,
    paper: '21.59x27.94',
    mt: 2.54,
    mb: 2.54,
    ml: 2.54,
    mr: 2.54,
  },
  apa: {
    font: 'Times New Roman',
    size: 12,
    spacing: '2',
    after: 0,
    indent: 1.27,
    paper: '21.59x27.94',
    mt: 2.54,
    mb: 2.54,
    ml: 2.54,
    mr: 2.54,
  },
  ms: {
    font: 'Times New Roman',
    size: 12,
    spacing: '2',
    after: 0,
    indent: 1.27,
    paper: '21x29.7',
    mt: 2.5,
    mb: 2.5,
    ml: 3,
    mr: 3,
  },
  novel: {
    font: 'Garamond',
    size: 11.5,
    spacing: '1.15',
    after: 0,
    indent: 0.5,
    paper: '14x21',
    mt: 2,
    mb: 2,
    ml: 2,
    mr: 1.7,
  },
};
