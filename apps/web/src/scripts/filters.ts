// Projects page: search, faceted filters and sorting.
// Progressive enhancement — without JavaScript the filter panel is hidden and
// every project stays listed, newest first. Filters live in the address bar
// (?layers=4,6&q=usb) so a filtered view can be shared as a link.

const FACETS = ['category', 'application', 'layers', 'complexity', 'platform', 'design', 'fab'] as const;
type Facet = (typeof FACETS)[number];
type Selection = Record<Facet, string[]>;
const COMPLEXITY_RANK: Record<string, number> = { C1: 1, C2: 2, C3: 3, C4: 4 };

export function initFilters(): void {
  const form = document.querySelector<HTMLFormElement>('[data-filters]');
  const table = document.querySelector<HTMLTableElement>('[data-projects]');
  const panel = document.querySelector<HTMLDetailsElement>('[data-filters-panel]');
  const search = form?.querySelector<HTMLInputElement>('input[type="search"]');
  const sortSel = document.querySelector<HTMLSelectElement>('[data-sort]');
  const countEl = document.querySelector<HTMLElement>('[data-count]');
  const chipsEl = document.querySelector<HTMLElement>('[data-chips]');
  const emptyEl = document.querySelector<HTMLElement>('[data-empty]');
  const activeEl = document.querySelector<HTMLElement>('[data-active-count]');
  const clearBtn = form?.querySelector<HTMLButtonElement>('[data-clear]');
  const tbody = table?.tBodies[0];
  if (!form || !table || !tbody || !search || !sortSel || !countEl || !chipsEl || !emptyEl || !clearBtn) return;

  const boxes = Array.from(form.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'));
  const legendOf = (name: string) => form.querySelector<HTMLElement>(`fieldset:has(input[name="${name}"])`)?.dataset.legend ?? name;
  const labelOf = (b: HTMLInputElement) => b.nextElementSibling?.textContent ?? b.value;
  const items = Array.from(tbody.rows).map((row) => ({
    row,
    d: row.dataset as Record<string, string>,
    text: (row.textContent ?? '').toLowerCase().replace(/\s+/g, ' '),
  }));

  if (panel && window.matchMedia('(max-width: 1000px)').matches) panel.open = false;

  const selection = (): Selection => {
    const s = Object.fromEntries(FACETS.map((f) => [f, [] as string[]])) as Selection;
    boxes.forEach((b) => { if (b.checked) s[b.name as Facet]?.push(b.value); });
    return s;
  };

  // OR within a facet, AND across facets, plus the text query.
  const matches = (it: (typeof items)[number], sel: Selection, q: string, ignore?: Facet) =>
    FACETS.every((f) => f === ignore || sel[f].length === 0 || sel[f].includes(it.d[f] ?? '')) && (!q || it.text.includes(q));

  const compare = (key: string) => (a: (typeof items)[number], b: (typeof items)[number]) => {
    const newest = (b.d.date ?? '').localeCompare(a.d.date ?? '');
    if (key === 'oldest') return -newest;
    if (key === 'name') return (a.d.name ?? '').localeCompare(b.d.name ?? '');
    if (key === 'complexity') return (COMPLEXITY_RANK[b.d.complexity ?? ''] ?? 0) - (COMPLEXITY_RANK[a.d.complexity ?? ''] ?? 0) || newest;
    return newest;
  };

  function render(writeUrl: boolean) {
    const sel = selection();
    const q = search!.value.trim().toLowerCase();
    let shown = 0;
    items.forEach((it) => {
      const ok = matches(it, sel, q);
      it.row.hidden = !ok;
      if (ok) shown++;
    });

    boxes.forEach((b) => {
      const n = items.filter((it) => it.d[b.name] === b.value && matches(it, sel, q, b.name as Facet)).length;
      const label = b.closest('label');
      const out = label?.querySelector('.n');
      if (out) out.textContent = String(n);
      label?.classList.toggle('is-empty', n === 0 && !b.checked);
    });

    items.slice().sort(compare(sortSel!.value)).forEach((it) => tbody!.appendChild(it.row));
    countEl!.textContent = `${shown} of ${items.length} projects`;
    table!.hidden = shown === 0;
    emptyEl!.hidden = shown !== 0;

    let active = q ? 1 : 0;
    chipsEl!.replaceChildren();
    boxes.filter((b) => b.checked).forEach((b) => {
      active++;
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip';
      chip.setAttribute('aria-label', `Remove filter ${legendOf(b.name)}: ${labelOf(b)}`);
      chip.textContent = `${legendOf(b.name)}: ${labelOf(b)}`;
      const x = document.createElement('span');
      x.setAttribute('aria-hidden', 'true');
      x.textContent = '×';
      chip.append(x);
      chip.addEventListener('click', () => { b.checked = false; render(true); });
      chipsEl!.append(chip);
    });
    if (activeEl) activeEl.textContent = active ? `(${active})` : '';
    clearBtn!.disabled = active === 0;
    if (writeUrl) writeParams(sel, q);
  }

  function writeParams(sel: Selection, q: string) {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    FACETS.forEach((f) => { if (sel[f].length) p.set(f, sel[f].join(',')); });
    if (sortSel!.value !== 'newest') p.set('sort', sortSel!.value);
    const qs = p.toString();
    history.replaceState(null, '', location.pathname + (qs ? `?${qs}` : ''));
  }

  function readParams() {
    const p = new URLSearchParams(location.search);
    search!.value = (p.get('q') ?? '').slice(0, 80);
    const s = p.get('sort');
    if (s && Array.from(sortSel!.options).some((o) => o.value === s)) sortSel!.value = s;
    FACETS.forEach((f) => {
      const vals = (p.get(f) ?? '').split(',').filter(Boolean);
      boxes.forEach((b) => { if (b.name === f) b.checked = vals.includes(b.value); });
    });
  }

  let timer: number | undefined;
  search.addEventListener('input', () => { window.clearTimeout(timer); timer = window.setTimeout(() => render(true), 120); });
  form.addEventListener('change', () => render(true));
  form.addEventListener('submit', (e) => e.preventDefault());
  sortSel.addEventListener('change', () => render(true));
  clearBtn.addEventListener('click', () => {
    boxes.forEach((b) => { b.checked = false; });
    search!.value = '';
    render(true);
    search!.focus();
  });

  readParams();
  render(false);
}
