// Theme handling for the design specimens.
// Order of precedence: saved choice (localStorage) → operating-system preference.
// Loaded synchronously in <head> so the page never flashes the wrong theme.
(function () {
  var KEY = 'can-theme';
  var root = document.documentElement;
  var saved = null;
  try { saved = localStorage.getItem(KEY); } catch (e) { /* storage blocked: fall back to OS */ }
  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = saved === 'light' || saved === 'dark' ? saved : (prefersDark ? 'dark' : 'light');

  document.addEventListener('DOMContentLoaded', function () {
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    function sync() {
      var dark = root.dataset.theme === 'dark';
      buttons.forEach(function (b) {
        var label = b.querySelector('[data-theme-label]');
        if (label) label.textContent = dark ? 'Dark' : 'Light';
        b.setAttribute('aria-label', 'Theme: ' + (dark ? 'dark' : 'light') + '. Switch to ' + (dark ? 'light' : 'dark') + ' theme');
      });
    }
    buttons.forEach(function (b) {
      b.addEventListener('click', function () {
        root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
        try { localStorage.setItem(KEY, root.dataset.theme); } catch (e) { /* ignore */ }
        sync();
      });
    });
    sync();
  });
})();
