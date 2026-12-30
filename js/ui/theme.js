/**
 * Modo claro y oscuro. Sigue el ajuste del sistema hasta que la persona elige uno.
 * Se carga sin `defer` para aplicar el tema antes de pintar la página.
 */
(() => {
  const STORAGE_KEY = 'paper-calculator-theme';
  const root = document.documentElement;
  const systemDark = window.matchMedia('(prefers-color-scheme: dark)');

  // El almacenamiento puede estar bloqueado, por ejemplo en navegación privada.
  function readChoice() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch {
      return null;
    }
  }

  function saveChoice(theme) {
    try {
      localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // El tema se aplica igual, pero no se recordará.
    }
  }

  let choice = readChoice();

  function applyTheme() {
    const isValid = choice === 'dark' || choice === 'light';
    const theme = isValid ? choice : systemDark.matches ? 'dark' : 'light';
    root.dataset.theme = theme;
    const button = document.getElementById('theme');
    if (button) button.textContent = theme === 'dark' ? 'Modo claro' : 'Modo oscuro';
  }

  applyTheme();
  systemDark.addEventListener('change', applyTheme);

  document.addEventListener('DOMContentLoaded', () => {
    applyTheme();
    document.getElementById('theme').addEventListener('click', () => {
      choice = root.dataset.theme === 'dark' ? 'light' : 'dark';
      saveChoice(choice);
      applyTheme();
    });
  });
})();
