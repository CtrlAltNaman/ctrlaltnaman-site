/**
 * Pure helpers derived from validated content: labels, status → visual state,
 * record counts, sorting, file formats and cross-file checks.
 * No I/O here, so the same code runs in the site build, the admin and tests.
 */
import { DESIGN_STAGES, COMPLEXITY, type Project, type Site } from './schema';

type Status = Project['status'];

export const LABELS = {
  design: { concept: 'Concept', schematic: 'Schematic', layout: 'Layout complete', released: 'Released for fabrication' },
  designShort: { concept: 'Concept', schematic: 'Schematic', layout: 'Layout', released: 'Released' },
  manufacturing: { 'not-fabricated': 'Not fabricated', fabricated: 'Fabricated (bare board)', assembled: 'Assembled' },
  validation: { 'not-tested': 'Not tested', partial: 'Partially tested', validated: 'Validated', issues: 'Issues found' },
  result: { 'not-run': 'Not run', pass: 'Pass', fail: 'Fail', partial: 'Partial' },
  requirement: { 'not-verified': 'Not verified', 'met-in-design': 'Met in design', verified: 'Verified', failed: 'Failed' },
  topic: {
    'component-selection': 'Component selection', power: 'Power', protection: 'Protection',
    'signal-integrity': 'Signal integrity', thermal: 'Thermal', grounding: 'Grounding',
    routing: 'Routing', manufacturability: 'Manufacturability', other: 'Other',
  },
  stack: { mask: 'Solder mask', copper: 'Copper', prepreg: 'Prepreg', core: 'Core' },
} as const;

/** Visual state used by the status component and tags. */
export type Tone = 'done' | 'partial' | 'pending' | 'issue';

export function statusTones(s: Status): { design: Tone; manufacturing: Tone; validation: Tone } {
  return {
    design: s.design === 'released' ? 'done' : 'partial',
    manufacturing: s.manufacturing === 'assembled' ? 'done' : s.manufacturing === 'fabricated' ? 'partial' : 'pending',
    validation: s.validation === 'validated' ? 'done' : s.validation === 'partial' ? 'partial' : s.validation === 'issues' ? 'issue' : 'pending',
  };
}

/** 1–4: how far along the design stages a project is (for the step meter). */
export const designStep = (stage: Status['design']) => DESIGN_STAGES.indexOf(stage) + 1;

/** Tag style for a test result or requirement status. */
export function resultTag(value: string): 'solid' | 'hatch' | 'red' | 'plain' {
  if (value === 'pass' || value === 'verified' || value === 'met-in-design') return 'solid';
  if (value === 'fail' || value === 'failed') return 'red';
  if (value === 'partial') return 'plain';
  return 'hatch';
}

/** Homepage record. Counted from data — never typed by hand. */
export function record(projects: Project[]) {
  return {
    documented: projects.length,
    fabricated: projects.filter((p) => p.status.manufacturing !== 'not-fabricated').length,
    assembled: projects.filter((p) => p.status.manufacturing === 'assembled').length,
    validated: projects.filter((p) => p.status.validation === 'validated').length,
  };
}

export type SortKey = 'newest' | 'oldest' | 'name' | 'complexity';
const cxRank = (c?: string) => (c ? COMPLEXITY.indexOf(c as (typeof COMPLEXITY)[number]) + 1 : 0);

export function sortProjects<T extends { data: Project }>(list: T[], key: SortKey = 'newest'): T[] {
  const byDate = (a: T, b: T) => b.data.date.localeCompare(a.data.date) || a.data.id.localeCompare(b.data.id);
  const sorted = [...list];
  if (key === 'oldest') sorted.sort((a, b) => -byDate(a, b));
  else if (key === 'name') sorted.sort((a, b) => a.data.title.localeCompare(b.data.title));
  else if (key === 'complexity') sorted.sort((a, b) => cxRank(b.data.complexity) - cxRank(a.data.complexity) || byDate(a, b));
  else sorted.sort(byDate);
  return sorted;
}

// ── Files ───────────────────────────────────────────────────────────────
const FORMATS: Record<string, { label: string; mime: string }> = {
  pdf: { label: 'PDF', mime: 'application/pdf' },
  zip: { label: 'ZIP', mime: 'application/zip' },
  csv: { label: 'CSV', mime: 'text/csv' },
  xlsx: { label: 'XLSX', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
  step: { label: 'STEP', mime: 'model/step' },
  stp: { label: 'STEP', mime: 'model/step' },
  stl: { label: 'STL', mime: 'model/stl' },
  kicad_pcb: { label: 'KICAD', mime: 'application/octet-stream' },
  kicad_sch: { label: 'KICAD', mime: 'application/octet-stream' },
  kicad_pro: { label: 'KICAD', mime: 'application/octet-stream' },
  epro: { label: 'EASYEDA', mime: 'application/octet-stream' },
  prjpcb: { label: 'ALTIUM', mime: 'application/octet-stream' },
  schdoc: { label: 'ALTIUM', mime: 'application/octet-stream' },
  pcbdoc: { label: 'ALTIUM', mime: 'application/octet-stream' },
  dsn: { label: 'ORCAD', mime: 'application/octet-stream' },
  opj: { label: 'ORCAD', mime: 'application/octet-stream' },
  brd: { label: 'ORCAD', mime: 'application/octet-stream' },
  gbr: { label: 'GERBER', mime: 'application/octet-stream' },
  drl: { label: 'DRILL', mime: 'application/octet-stream' },
  png: { label: 'PNG', mime: 'image/png' },
  jpg: { label: 'JPG', mime: 'image/jpeg' },
  jpeg: { label: 'JPG', mime: 'image/jpeg' },
  webp: { label: 'WEBP', mime: 'image/webp' },
};

export function fileFormat(pathOrUrl: string) {
  const name = pathOrUrl.split('/').pop() ?? '';
  const ext = name.includes('.') ? name.split('.').pop()!.toLowerCase() : '';
  return { name, ext, ...(FORMATS[ext] ?? { label: ext.toUpperCase() || 'FILE', mime: 'application/octet-stream' }) };
}

export function formatBytes(bytes?: number): string {
  if (bytes === undefined) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let n = bytes / 1024;
  let u = 0;
  while (n >= 1024 && u < units.length - 1) { n /= 1024; u++; }
  return `${n >= 100 ? Math.round(n) : n.toFixed(1)} ${units[u]}`;
}

// ── Cross-file checks (things one project.yaml cannot know on its own) ───
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function crossCheck(projects: { id: string; data: Project }[], site: Site): string[] {
  const errors: string[] = [];
  const numbers = new Map<string, string>();
  for (const { id: slug, data: p } of projects) {
    if (!SLUG.test(slug) || slug.length > 80) errors.push(`${slug}: folder name must be lower-case words separated by "-" (max 80 characters)`);
    if (!p.id.startsWith(`${site.projectPrefix}-`)) errors.push(`${slug}: project number ${p.id} must start with "${site.projectPrefix}-"`);
    if (numbers.has(p.id)) errors.push(`${slug}: project number ${p.id} is already used by ${numbers.get(p.id)}`);
    numbers.set(p.id, slug);
    if (!site.categories.includes(p.category)) errors.push(`${slug}: category "${p.category}" is not in site.yaml categories`);
  }
  return errors;
}
