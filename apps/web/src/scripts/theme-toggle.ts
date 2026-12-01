// Theme switch. The initial theme is set by a tiny inline script in <head>
// (saved choice → operating-system preference); this file wires the button.
const KEY = 'can-theme';
const root = document.documentElement;
const buttons = document.querySelectorAll<HTMLButtonElement>('[data-theme-toggle]');

function sync() {
  const dark = root.dataset.theme === 'dark';
  buttons.forEach((b) => {
    const label = b.querySelector('[data-theme-label]');
    if (label) label.textContent = dark ? 'Dark' : 'Light';
    b.setAttribute('aria-label', `Theme: ${dark ? 'dark' : 'light'}. Switch to ${dark ? 'light' : 'dark'} theme`);
  });
}

buttons.forEach((b) =>
  b.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, root.dataset.theme);
    } catch {
      /* storage unavailable: the choice lasts for this page only */
    }
    sync();
  }),
);

sync();
