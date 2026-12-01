import { describe, expect, it } from 'vitest';
import { createProjectSchema, projectPath, FILE_EXTENSIONS, siteSchema } from '../src/schema';
import { crossCheck, record, formatBytes, fileFormat, sortProjects } from '../src/derive';

const schema = createProjectSchema();

const base = () => ({
  schema: 1,
  id: 'NS-001',
  title: 'Test board',
  summary: 'A board used by the test suite.',
  date: '2026-11',
  category: 'Embedded systems',
  status: { design: 'layout' },
});

const errorsOf = (input: unknown) => {
  const r = schema.safeParse(input);
  return r.success ? [] : r.error.issues.map((i) => i.message);
};

describe('project schema — shape', () => {
  it('accepts a minimal project and fills defaults', () => {
    const r = schema.parse(base());
    expect(r.status.manufacturing).toBe('not-fabricated');
    expect(r.status.validation).toBe('not-tested');
    expect(r.demo).toBe(false);
  });

  it('rejects unknown fields (typos are caught, not silently ignored)', () => {
    expect(errorsOf({ ...base(), summery: 'typo' }).length).toBeGreaterThan(0);
  });

  it('rejects malformed dates and project numbers', () => {
    expect(errorsOf({ ...base(), date: '2026-13' }).length).toBeGreaterThan(0);
    expect(errorsOf({ ...base(), id: 'ns-1' }).length).toBeGreaterThan(0);
  });
});

describe('project schema — honesty rules', () => {
  const fabricated = { design: 'released', manufacturing: 'assembled' };

  it('rejects a "pass" without a measured value or evidence', () => {
    const e = errorsOf({ ...base(), status: { ...fabricated, validation: 'partial' }, testing: { tests: [{ id: 'T-01', check: '3V3 rail', result: 'pass' }] } });
    expect(e.join()).toMatch(/needs a measured value/);
  });

  it('accepts a "pass" with a measured value on a fabricated board', () => {
    const e = errorsOf({ ...base(), status: { ...fabricated, validation: 'validated' }, testing: { tests: [{ id: 'T-01', check: '3V3 rail', result: 'pass', measured: '3.29 V' }] } });
    expect(e).toEqual([]);
  });

  it('rejects "validated" when any planned test has not passed', () => {
    const e = errorsOf({
      ...base(), status: { ...fabricated, validation: 'validated' },
      testing: { tests: [{ id: 'T-01', check: 'a', result: 'pass', measured: '1 V' }, { id: 'T-02', check: 'b' }] },
    });
    expect(e.join()).toMatch(/every planned test must have passed/);
  });

  it('rejects "validated" with no tests at all', () => {
    expect(errorsOf({ ...base(), status: { ...fabricated, validation: 'validated' } }).join()).toMatch(/at least one test/);
  });

  it('rejects any validation claim on an unfabricated board', () => {
    expect(errorsOf({ ...base(), status: { design: 'layout', validation: 'partial' } }).join()).toMatch(/not been fabricated/);
  });

  it('rejects test results on an unfabricated board', () => {
    const e = errorsOf({ ...base(), testing: { tests: [{ id: 'T-01', check: 'x', result: 'fail', measured: '0 V' }] } });
    expect(e.join()).toMatch(/cannot have test results/);
  });

  it('rejects "not tested" when tests have results', () => {
    const e = errorsOf({ ...base(), status: { ...fabricated, validation: 'not-tested' }, testing: { tests: [{ id: 'T-01', check: 'x', result: 'pass', measured: '1 V' }] } });
    expect(e.join()).toMatch(/some tests have results/);
  });

  it('rejects a fabricated board whose design is not released', () => {
    expect(errorsOf({ ...base(), status: { design: 'layout', manufacturing: 'fabricated' } }).join()).toMatch(/released/);
  });

  it('rejects fabrication or assembly photos for boards that do not exist', () => {
    const fig = (kind: string) => ({ src: 'images/a.jpg', kind, caption: 'c', alt: 'a' });
    expect(errorsOf({ ...base(), figures: [fig('photo-fabrication')] }).join()).toMatch(/fabrication photos/);
    expect(errorsOf({ ...base(), status: { design: 'released', manufacturing: 'fabricated' }, figures: [fig('photo-assembly')] }).join()).toMatch(/assembly photos/);
  });

  it('rejects measurement figures when nothing has been measured', () => {
    expect(errorsOf({ ...base(), figures: [{ src: 'images/scope.png', kind: 'scope-capture', caption: 'c', alt: 'a' }] }).join()).toMatch(/measurement figures/);
  });

  it('rejects "verified" requirements and measured impedance on unfabricated boards', () => {
    expect(errorsOf({ ...base(), objectives: { requirements: [{ id: 'R-01', text: 'x', status: 'verified' }] } }).join()).toMatch(/met-in-design/);
    expect(errorsOf({ ...base(), specs: { impedance: [{ net: 'USB', target: '90 Ω', measured: '91 Ω' }] } }).join()).toMatch(/impedance/);
  });

  it('rejects duplicate ids and dangling figure references', () => {
    const e = errorsOf({ ...base(), hero: 'F-09', decisions: [{ id: 'D-01', title: 'a', topic: 'power', decision: 'x' }, { id: 'D-01', title: 'b', topic: 'power', decision: 'y' }] });
    expect(e.join()).toMatch(/duplicate id D-01/);
    expect(e.join()).toMatch(/unknown figure F-09/);
  });
});

describe('file paths — traversal and unsafe names are rejected', () => {
  const files = projectPath('files', FILE_EXTENSIONS);
  it.each([
    'files/schematic.pdf', 'files/ns-001_gerbers_rev-a.zip', 'files/board.kicad_pcb', 'files/top.schdoc',
  ])('accepts %s', (p) => expect(files.safeParse(p).success).toBe(true));
  it.each([
    '../secrets.pdf', 'files/../../x.pdf', '/etc/passwd', 'files/sub/x.pdf', 'files/.hidden.pdf', 'files/Board.PDF',
    'files/run.exe', 'files/x.pdf.exe', 'files/x.html', 'files/x.svg', 'files/evil.exe.zip', 'images/x.pdf', 'files/x%2e%2e.pdf', 'files\\x.pdf',
  ])('rejects %s', (p) => expect(files.safeParse(p).success).toBe(false));

  it('rejects SVG figures (SVG can contain scripts)', () => {
    expect(errorsOf({ ...base(), figures: [{ src: 'images/drawing.svg', kind: 'other', caption: 'c', alt: 'a' }] }).length).toBeGreaterThan(0);
  });

  it('only accepts GitHub Releases URLs for large files', () => {
    const f = (url: string) => errorsOf({ ...base(), files: [{ label: 'STEP', kind: 'step', url }] });
    expect(f('https://github.com/user/ctrlaltnaman-content/releases/download/ns-001-a/board.step')).toEqual([]);
    expect(f('https://evil.example/board.step').length).toBeGreaterThan(0);
    expect(f('javascript:alert(1)').length).toBeGreaterThan(0);
  });
});

describe('derived helpers', () => {
  const projects = [
    { id: 'a-board', data: schema.parse({ ...base(), id: 'NS-001', date: '2026-01', complexity: 'C1' }) },
    { id: 'b-board', data: schema.parse({ ...base(), id: 'NS-002', date: '2026-05', complexity: 'C3', title: 'Alpha' }) },
  ];
  it('counts the record from data', () => {
    expect(record(projects.map((p) => p.data))).toEqual({ documented: 2, fabricated: 0, assembled: 0, validated: 0 });
  });
  it('sorts newest, oldest, name and complexity', () => {
    expect(sortProjects(projects).map((p) => p.id)).toEqual(['b-board', 'a-board']);
    expect(sortProjects(projects, 'oldest').map((p) => p.id)).toEqual(['a-board', 'b-board']);
    expect(sortProjects(projects, 'name').map((p) => p.id)).toEqual(['b-board', 'a-board']);
    expect(sortProjects(projects, 'complexity').map((p) => p.id)).toEqual(['b-board', 'a-board']);
  });
  it('formats file sizes and formats', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(421_888)).toBe('412 KB');
    expect(formatBytes(1_258_291)).toBe('1.2 MB');
    expect(fileFormat('files/board.kicad_pcb').label).toBe('KICAD');
    expect(fileFormat('https://github.com/u/r/releases/download/t/board.step').label).toBe('STEP');
  });
  it('cross-checks categories, prefixes, duplicates and folder names', () => {
    const site = siteSchema.parse({
      schema: 1, brand: 'B', owner: 'O', siteUrl: 'https://example.com', projectPrefix: 'NS', description: 'd',
      headline: ['A', 'B'], intro: 'i', about: { lead: 'l' }, categories: ['Power electronics'],
      complexity: { C1: 'a', C2: 'b', C3: 'c', C4: 'd' },
    });
    const errs = crossCheck([...projects, { id: 'Bad_Folder', data: projects[0].data }], site);
    expect(errs.join('\n')).toMatch(/not in site.yaml categories/);
    expect(errs.join('\n')).toMatch(/already used/);
    expect(errs.join('\n')).toMatch(/folder name/);
  });
});
