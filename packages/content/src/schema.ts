/**
 * CtrlAltNaman content model.
 *
 * One folder per project:  projects/<slug>/project.yaml  (+ images/, files/)
 * plus one site-wide file: site.yaml
 *
 * The same schema is used by the public site build, the admin (Phase 4) and
 * the publishing pipeline (Phase 3), so a project that passes here is valid
 * everywhere. Besides shape checks it enforces honesty rules — e.g. a test
 * cannot "pass" without a measured value, and an unfabricated board cannot be
 * "validated". A project that breaks a rule fails the build, so the last good
 * version of the site stays live.
 */
import { z } from 'zod';

// ── Controlled vocabularies (their meaning is enforced, so they live in code) ──
export const DESIGN_STAGES = ['concept', 'schematic', 'layout', 'released'] as const;
export const MANUFACTURING = ['not-fabricated', 'fabricated', 'assembled'] as const;
export const VALIDATION = ['not-tested', 'partial', 'validated', 'issues'] as const;
export const TEST_RESULTS = ['not-run', 'pass', 'fail', 'partial'] as const;
export const REQUIREMENT_STATUS = ['not-verified', 'met-in-design', 'verified', 'failed'] as const;
export const COMPLEXITY = ['C1', 'C2', 'C3', 'C4'] as const;
export const STACKUP_TYPES = ['mask', 'copper', 'prepreg', 'core'] as const;
export const FIGURE_KINDS = [
  'render-3d', 'render-top', 'render-bottom', 'schematic', 'layout', 'placement', 'routing',
  'stackup', 'mechanical', 'photo-fabrication', 'photo-assembly', 'scope-capture', 'measurement', 'other',
] as const;
export const FILE_KINDS = [
  'schematic', 'layout', 'gerber', 'drill', 'bom', 'pick-and-place', 'eda-source',
  'step', 'stl', 'documentation', 'package', 'other',
] as const;
export const DECISION_TOPICS = [
  'component-selection', 'power', 'protection', 'signal-integrity', 'thermal',
  'grounding', 'routing', 'manufacturability', 'other',
] as const;

/** Raster formats accepted for figures. SVG is excluded: it can carry scripts. */
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'avif'] as const;
/** Downloadable engineering formats (lower-case). Anything else is rejected. */
export const FILE_EXTENSIONS = [
  'pdf', 'png', 'jpg', 'jpeg', 'webp', 'zip', 'csv', 'xlsx', 'step', 'stp', 'stl',
  'kicad_pcb', 'kicad_sch', 'kicad_pro', 'epro', 'prjpcb', 'schdoc', 'pcbdoc',
  'dsn', 'opj', 'brd', 'gbr', 'drl',
] as const;

// ── Building blocks ─────────────────────────────────────────────────────────
const line = (max = 200) => z.string().trim().min(1).max(max);
/** Markdown text. Rendered with raw HTML disabled and sanitised (see markdown.ts). */
const md = z.string().trim().min(1).max(20_000);
const idOf = (prefix: string) => z.string().regex(new RegExp(`^${prefix}-\\d{2,3}$`), `must look like ${prefix}-01`);

/**
 * A path inside the project folder, e.g. "images/top-render.png".
 * Lower-case letters, digits, dot, dash and underscore only; exactly one folder
 * level; one of the allowed extensions. This blocks "../", absolute paths,
 * hidden files and double extensions such as "board.pdf.exe".
 */
export function projectPath(dir: 'images' | 'files', extensions: readonly string[]) {
  const ext = extensions.map((e) => e.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  return z
    .string()
    .regex(new RegExp(`^${dir}/[a-z0-9][a-z0-9_-]*(\\.[a-z0-9_-]+)*\\.(${ext})$`),
      `must be "${dir}/<name>.<ext>" using lower-case a–z, 0–9, "-", "_" and an allowed extension`)
    .refine((p) => !/\.(exe|bat|cmd|sh|js|mjs|html?|svg|php|ps1|vbs|jar|msi|scr|com)\./.test(p), 'double extensions are not allowed');
}

const GITHUB_RELEASE = /^https:\/\/github\.com\/[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}\/releases\/download\/[A-Za-z0-9._-]{1,128}\/[A-Za-z0-9._-]{1,200}$/;

// ── Project ─────────────────────────────────────────────────────────────────
type ImageField = () => z.ZodType;

export function createProjectSchema(opts: { image?: ImageField } = {}) {
  const imageSrc = opts.image ?? (() => projectPath('images', IMAGE_EXTENSIONS));

  const figure = z.object({
    id: idOf('F').optional(),
    src: imageSrc(),
    kind: z.enum(FIGURE_KINDS),
    caption: line(200),
    alt: line(300),
    source: line(120).optional(),
  });

  const file = z
    .object({
      label: line(120),
      description: line(200).optional(),
      kind: z.enum(FILE_KINDS),
      /** A file stored in the project folder (served from GitHub). */
      path: projectPath('files', FILE_EXTENSIONS).optional(),
      /** A large file attached to a GitHub Release. */
      url: z.string().regex(GITHUB_RELEASE, 'must be a GitHub Releases download URL').optional(),
      /** Bytes. Written by the publishing pipeline for Release files; computed for local files. */
      size: z.number().int().positive().optional(),
    })
    .refine((f) => Boolean(f.path) !== Boolean(f.url), 'a file needs exactly one of "path" or "url"');

  const test = z.object({
    id: idOf('T'),
    check: line(200),
    method: line(120).optional(),
    expected: line(80).optional(),
    measured: line(80).optional(),
    instrument: line(120).optional(),
    result: z.enum(TEST_RESULTS).default('not-run'),
    evidence: idOf('F').optional(),
    notes: md.optional(),
  });

  return z
    .object({
      schema: z.literal(1),
      id: z.string().regex(/^[A-Z]{1,4}-\d{3,4}$/, 'project number must look like NS-001'),
      title: line(90),
      summary: line(240),
      demo: z.boolean().default(false),
      featured: z.boolean().default(false),
      date: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'date must be YYYY-MM'),
      revision: z.string().regex(/^[A-Z]{1,2}\d?$/).default('A'),
      category: line(60),
      application: line(60).optional(),
      complexity: z.enum(COMPLEXITY).optional(),
      platform: line(60).optional(),
      role: line(120).optional(),
      team: line(120).optional(),
      tools: z.array(line(40)).max(8).optional(),

      status: z.object({
        design: z.enum(DESIGN_STAGES),
        manufacturing: z.enum(MANUFACTURING).default('not-fabricated'),
        validation: z.enum(VALIDATION).default('not-tested'),
      }),

      overview: md.optional(),

      objectives: z
        .object({
          problem: md.optional(),
          goals: z.array(line(300)).max(20).optional(),
          requirements: z
            .array(z.object({ id: idOf('R'), text: line(300), verifiedBy: line(120).optional(), status: z.enum(REQUIREMENT_STATUS).default('not-verified') }))
            .max(60)
            .optional(),
          constraints: z.array(line(300)).max(20).optional(),
        })
        .optional(),

      specs: z
        .object({
          width: z.number().positive().max(2000).optional(),
          height: z.number().positive().max(2000).optional(),
          layers: z.number().int().min(1).max(64).optional(),
          thickness: z.number().positive().max(10).optional(),
          copperOuter: z.number().positive().max(10).optional(),
          copperInner: z.number().positive().max(10).optional(),
          material: line(60).optional(),
          finish: line(60).optional(),
          voltage: line(80).optional(),
          power: line(80).optional(),
          mainComponents: z.array(line(80)).max(30).optional(),
          connectors: z.array(line(80)).max(30).optional(),
          stackup: z.array(z.object({ name: line(40), type: z.enum(STACKUP_TYPES), layer: line(20).optional(), thickness: line(20).optional() })).max(40).optional(),
          impedance: z.array(z.object({ net: line(60), target: line(40), geometry: line(120).optional(), measured: line(40).optional() })).max(20).optional(),
        })
        .optional(),

      hero: idOf('F').optional(),
      figures: z.array(figure).max(60).optional(),

      decisions: z
        .array(z.object({ id: idOf('D'), title: line(120), topic: z.enum(DECISION_TOPICS), decision: md, alternatives: md.optional(), rationale: md.optional(), outcome: md.optional() }))
        .max(40)
        .optional(),

      manufacturing: z
        .object({
          notes: md.optional(),
          assembly: md.optional(),
          fabSpec: z.array(z.object({ parameter: line(60), value: line(80) })).max(30).optional(),
        })
        .optional(),

      testing: z.object({ setup: md.optional(), tests: z.array(test).max(80).optional() }).optional(),

      challenges: z
        .array(z.object({ id: idOf('C'), problem: md, investigation: md.optional(), change: md.optional(), lesson: md.optional() }))
        .max(30)
        .optional(),
      improvements: z.array(line(300)).max(30).optional(),

      files: z.array(file).max(60).optional(),
      repository: z.string().regex(/^https:\/\/github\.com\/[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}(\/tree\/[A-Za-z0-9._\/-]{1,200})?$/, 'must be a github.com repository URL').optional(),
    })
    .strict()
    .superRefine((p, ctx) => {
      const issue = (path: (string | number)[], message: string) => ctx.addIssue({ code: 'custom', path, message });
      const tests = p.testing?.tests ?? [];
      const figures = p.figures ?? [];
      const figureIds = new Set(figures.map((f) => f.id).filter(Boolean));
      const fabricated = p.status.manufacturing !== 'not-fabricated';

      // Unique identifiers inside each list
      const unique = (list: { id?: string }[] | undefined, path: string[]) => {
        const seen = new Set<string>();
        list?.forEach((item, i) => {
          if (!item.id) return;
          if (seen.has(item.id)) issue([...path, i, 'id'], `duplicate id ${item.id}`);
          seen.add(item.id);
        });
      };
      unique(figures, ['figures']);
      unique(p.decisions, ['decisions']);
      unique(p.challenges, ['challenges']);
      unique(p.objectives?.requirements, ['objectives', 'requirements']);
      unique(tests, ['testing', 'tests']);

      if (p.hero && !figureIds.has(p.hero)) issue(['hero'], `hero refers to unknown figure ${p.hero}`);

      // ── Honesty rules ──────────────────────────────────────────────────
      tests.forEach((t, i) => {
        if (t.result !== 'not-run' && !t.measured && !t.evidence)
          issue(['testing', 'tests', i, 'measured'], `${t.id}: a "${t.result}" result needs a measured value or an evidence figure`);
        if (t.evidence && !figureIds.has(t.evidence)) issue(['testing', 'tests', i, 'evidence'], `${t.id}: evidence refers to unknown figure ${t.evidence}`);
        if (t.result !== 'not-run' && !fabricated) issue(['testing', 'tests', i, 'result'], `${t.id}: a board that has not been fabricated cannot have test results`);
      });

      const run = tests.filter((t) => t.result !== 'not-run');
      switch (p.status.validation) {
        case 'not-tested':
          if (run.length) issue(['status', 'validation'], 'status says "not tested" but some tests have results');
          break;
        case 'partial':
          if (!run.length) issue(['status', 'validation'], '"partially tested" needs at least one test with a result');
          break;
        case 'validated':
          if (!tests.length || run.length !== tests.length || tests.some((t) => t.result !== 'pass'))
            issue(['status', 'validation'], '"validated" needs at least one test, and every planned test must have passed');
          break;
        case 'issues':
          if (!tests.some((t) => t.result === 'fail' || t.result === 'partial') && !(p.challenges?.length))
            issue(['status', 'validation'], '"issues found" needs a failed/partial test or a documented challenge');
          break;
      }

      if (!fabricated && p.status.validation !== 'not-tested')
        issue(['status', 'validation'], 'a board that has not been fabricated must be "not tested"');
      if (fabricated && p.status.design !== 'released')
        issue(['status', 'design'], 'a fabricated board must have design stage "released"');

      figures.forEach((f, i) => {
        if (f.kind === 'photo-fabrication' && !fabricated) issue(['figures', i, 'kind'], 'fabrication photos need manufacturing status "fabricated" or "assembled"');
        if (f.kind === 'photo-assembly' && p.status.manufacturing !== 'assembled') issue(['figures', i, 'kind'], 'assembly photos need manufacturing status "assembled"');
        if ((f.kind === 'scope-capture' || f.kind === 'measurement') && !run.length) issue(['figures', i, 'kind'], 'measurement figures need at least one test with a result');
      });

      p.objectives?.requirements?.forEach((r, i) => {
        if ((r.status === 'verified' || r.status === 'failed') && !fabricated)
          issue(['objectives', 'requirements', i, 'status'], `${r.id}: only a fabricated board can be "${r.status}" — use "met-in-design" for design checks`);
      });
      p.specs?.impedance?.forEach((z, i) => {
        if (z.measured && !fabricated) issue(['specs', 'impedance', i, 'measured'], 'impedance can only be measured on a fabricated board');
      });
    });
}

export type Project = z.infer<ReturnType<typeof createProjectSchema>>;

// ── Site settings (site.yaml) ───────────────────────────────────────────────
export const siteSchema = z
  .object({
    schema: z.literal(1),
    brand: line(40),
    owner: line(80),
    siteUrl: z.url({ protocol: /^https$/ }),
    projectPrefix: z.string().regex(/^[A-Z]{1,4}$/),
    description: line(200),
    /** Shows a red "placeholder" mark next to bio, facts and tool lists. */
    placeholders: z.boolean().default(false),
    headline: z.array(line(14)).min(2).max(5),
    intro: line(200),
    about: z.object({ lead: md, body: md.optional(), facts: z.array(z.object({ label: line(30), value: line(80) })).max(8).optional() }),
    capabilities: z.array(z.object({ title: line(30), text: line(160) })).max(8).optional(),
    tools: z.array(line(40)).max(12).optional(),
    categories: z.array(line(60)).min(1).max(30),
    complexity: z.object({ C1: line(120), C2: line(120), C3: line(120), C4: line(120) }),
    links: z
      .object({
        github: z.string().regex(/^https:\/\/github\.com\/[A-Za-z0-9-]{1,39}$/).optional(),
        linkedin: z.string().regex(/^https:\/\/(www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]{3,100}\/?$/).optional(),
        email: z.email().optional(),
        resume: z.string().regex(/^[a-z0-9][a-z0-9_-]*\.pdf$/).optional(),
      })
      .strict()
      .default({}),
    contact: z.object({ enabled: z.boolean().default(false), note: line(200).optional() }).default({ enabled: false }),
  })
  .strict();

export type Site = z.infer<typeof siteSchema>;
