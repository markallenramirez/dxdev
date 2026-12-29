// Loaded in <head> so the right colors are set before the page is drawn.
// Follows the system setting until the user picks a theme with the #theme button.
(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const icon = (shape) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${shape}</svg>`;
  const moon = icon('<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/>');
  const sun = icon('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>');
  const isDark = () => document.documentElement.dataset.theme === 'dark';

  function apply() {
    const theme = localStorage.getItem('theme') || (system.matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    const button = document.getElementById('theme');
    if (button) {
      button.innerHTML = isDark() ? sun : moon;
      button.title = isDark() ? 'Switch to light mode' : 'Switch to dark mode';
      button.setAttribute('aria-label', button.title);
    }
    document.dispatchEvent(new Event('themechange'));
  }

  apply();
  system.addEventListener('change', apply);
  // The Back button can restore a page as it was before the theme changed.
  window.addEventListener('pageshow', apply);
  document.addEventListener('DOMContentLoaded', () => {
    apply();
    document.getElementById('theme').onclick = () => {
      localStorage.setItem('theme', isDark() ? 'light' : 'dark');
      apply();
    };
  });
})();
