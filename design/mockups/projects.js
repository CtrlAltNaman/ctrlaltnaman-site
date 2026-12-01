// Projects page: search, faceted filters and sorting.
// Progressive enhancement — without JavaScript every project row stays visible
// (newest first) and the filter panel is simply ignored.
// Filters are kept in the address bar (?layers=4,6&q=usb) so links can be shared.
(function () {
  'use strict';

  var FACETS = ['category', 'application', 'layers', 'complexity', 'platform', 'design', 'fab'];
  var LABELS = { category: 'Category', application: 'Application', layers: 'Layers', complexity: 'Complexity', platform: 'Platform', design: 'Design', fab: 'Manufacturing' };
  var COMPLEXITY = { C1: 1, C2: 2, C3: 3, C4: 4 };

  var form = document.querySelector('[data-filters]');
  var table = document.querySelector('[data-projects]');
  if (!form || !table) return;

  var panel = document.querySelector('[data-filters-panel]');
  var tbody = table.tBodies[0];
  var search = form.querySelector('input[type="search"]');
  var sortSel = document.querySelector('[data-sort]');
  var countEl = document.querySelector('[data-count]');
  var chipsEl = document.querySelector('[data-chips]');
  var emptyEl = document.querySelector('[data-empty]');
  var activeEl = document.querySelector('[data-active-count]');
  var clearBtn = form.querySelector('[data-clear]');
  var boxes = Array.prototype.slice.call(form.querySelectorAll('input[type="checkbox"]'));

  var items = Array.prototype.map.call(tbody.rows, function (row) {
    return { row: row, d: row.dataset, text: row.textContent.toLowerCase().replace(/\s+/g, ' ') };
  });

  // Collapse the filter panel by default on small screens.
  if (panel && window.matchMedia('(max-width: 1000px)').matches) panel.open = false;

  function selection() {
    var s = {};
    FACETS.forEach(function (f) { s[f] = []; });
    boxes.forEach(function (b) { if (b.checked) s[b.name].push(b.value); });
    return s;
  }

  // An item matches when, for every facet with a selection, its value is one of
  // the selected values (OR within a facet, AND across facets) and it contains the query.
  function matches(item, sel, q, ignoreFacet) {
    for (var i = 0; i < FACETS.length; i++) {
      var f = FACETS[i];
      if (f === ignoreFacet || !sel[f].length) continue;
      if (sel[f].indexOf(item.d[f]) === -1) return false;
    }
    return !q || item.text.indexOf(q) !== -1;
  }

  function comparator(key) {
    return function (a, b) {
      if (key === 'oldest') return a.d.date.localeCompare(b.d.date);
      if (key === 'name') return a.d.name.localeCompare(b.d.name);
      if (key === 'complexity') return (COMPLEXITY[b.d.complexity] || 0) - (COMPLEXITY[a.d.complexity] || 0) || b.d.date.localeCompare(a.d.date);
      return b.d.date.localeCompare(a.d.date); // newest
    };
  }

  function render(writeUrl) {
    var sel = selection();
    var q = search.value.trim().toLowerCase();
    var shown = 0;

    items.forEach(function (it) {
      var ok = matches(it, sel, q);
      it.row.hidden = !ok;
      if (ok) shown++;
    });

    // Option counts: how many results each option would give, given the other facets.
    boxes.forEach(function (b) {
      var n = items.filter(function (it) { return it.d[b.name] === b.value && matches(it, sel, q, b.name); }).length;
      var label = b.closest('label');
      label.querySelector('.n').textContent = n;
      label.classList.toggle('is-empty', n === 0 && !b.checked);
    });

    items.slice().sort(comparator(sortSel.value)).forEach(function (it) { tbody.appendChild(it.row); });

    countEl.textContent = shown + ' of ' + items.length + ' projects';
    table.hidden = shown === 0;
    emptyEl.hidden = shown !== 0;

    var active = 0;
    chipsEl.textContent = '';
    FACETS.forEach(function (f) {
      sel[f].forEach(function (v) {
        active++;
        var chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'chip';
        chip.setAttribute('aria-label', 'Remove filter ' + LABELS[f] + ': ' + v);
        chip.textContent = LABELS[f] + ': ' + (v === 'None' ? 'No MCU' : v);
        var x = document.createElement('span');
        x.setAttribute('aria-hidden', 'true');
        x.textContent = '×';
        chip.appendChild(x);
        chip.addEventListener('click', function () {
          boxes.forEach(function (b) { if (b.name === f && b.value === v) b.checked = false; });
          render(true);
        });
        chipsEl.appendChild(chip);
      });
    });
    if (q) active++;
    if (activeEl) activeEl.textContent = active ? '(' + active + ')' : '';
    clearBtn.disabled = active === 0;

    if (writeUrl) writeParams(sel, q);
  }

  function writeParams(sel, q) {
    var p = new URLSearchParams();
    if (q) p.set('q', q);
    FACETS.forEach(function (f) { if (sel[f].length) p.set(f, sel[f].join(',')); });
    if (sortSel.value !== 'newest') p.set('sort', sortSel.value);
    var qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? '?' + qs : ''));
  }

  function readParams() {
    var p = new URLSearchParams(location.search);
    search.value = p.get('q') || '';
    var s = p.get('sort');
    if (s && sortSel.querySelector('option[value="' + CSS.escape(s) + '"]')) sortSel.value = s;
    FACETS.forEach(function (f) {
      var vals = (p.get(f) || '').split(',').filter(Boolean);
      boxes.forEach(function (b) { if (b.name === f) b.checked = vals.indexOf(b.value) !== -1; });
    });
  }

  var t;
  search.addEventListener('input', function () { clearTimeout(t); t = setTimeout(function () { render(true); }, 120); });
  form.addEventListener('change', function () { render(true); });
  sortSel.addEventListener('change', function () { render(true); });
  clearBtn.addEventListener('click', function () {
    boxes.forEach(function (b) { b.checked = false; });
    search.value = '';
    render(true);
    search.focus();
  });

  readParams();
  render(false);
})();
