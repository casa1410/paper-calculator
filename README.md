# Calculadora de páginas

**Úsala aquí: https://paper-calculator-casa1410.web.app**

Calcula cuántas páginas ocupará un documento o una historia según la cantidad de palabras, la fuente, el tamaño de letra, el interlineado, los márgenes, el papel y otros ajustes.

Funciona por completo en el navegador, sin registro, sin instalación y sin enviar el texto a ningún servidor.

## Uso

Entra en https://paper-calculator-casa1410.web.app, o descarga el repositorio y abre `index.html` con doble clic. No hay que compilar ni instalar nada.

## Estructura

```
paper-calculator/
├── index.html              Estructura de la página
├── css/styles.css          Estilos
├── js/
│   ├── data/
│   │   ├── fonts.js        Medidas de las fuentes (archivo generado)
│   │   ├── presets.js      Formatos listos: APA, manuscrito, novela...
│   │   └── samples.js      Textos de ejemplo para estimar
│   ├── core/layout.js      Cálculo de líneas y páginas, sin interfaz
│   └── ui/
│       ├── theme.js        Modo claro y oscuro
│       ├── preview.js      Vista previa de la primera página
│       └── app.js          Formulario y resultados
├── tests/layout.test.js    Pruebas del cálculo
└── tools/measure-fonts.js  Genera js/data/fonts.js
```

Los scripts comparten el objeto global `PaperCalc` en lugar de usar módulos ES, porque los navegadores bloquean los módulos al abrir la página como archivo local. El orden de carga está en `index.html`.

## Cómo calcula

1. Mide cada palabra con los anchos reales de la fuente elegida.
2. Reparte las palabras en líneas según el ancho disponible.
3. Reparte las líneas en páginas sin dejar sola la primera ni la última línea de un párrafo, como hace Word.

Si solo se indica la cantidad de palabras, usa un texto de ejemplo del idioma elegido, así que el resultado es una estimación.

## Precisión

Se comparó con Microsoft Word 16 en nueve documentos de 20.000 y 30.000 palabras. Ocho dieron el mismo número de páginas; con Courier New, la calculadora dio 91 y Word 89. Los capítulos, las imágenes y las columnas no se han comparado con Word.

No tiene en cuenta las notas al pie, la división de palabras con guiones ni la negrita.

## Desarrollo

Requiere Node.js 20 o posterior. No tiene dependencias.

```bash
npm test         # Ejecuta las pruebas
npm run fonts    # Vuelve a medir las fuentes (solo Windows)
```

Para añadir una fuente, inclúyela en `FONT_FILES`, dentro de `tools/measure-fonts.js`, y ejecuta `npm run fonts`.

## Publicación

La página se publica en Firebase Hosting, en un sitio propio dentro del proyecto `cm-control-gastos`. La configuración está en `firebase.json`.

```bash
npx firebase-tools deploy --only hosting
```
