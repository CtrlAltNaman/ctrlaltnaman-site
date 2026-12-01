# CtrlAltNaman — site source

Source code for **CtrlAltNaman**, the PCB engineering portfolio of Naman Singh: the public website, (later) the private admin, and the shared content rules.

Architecture and every decision so far: [docs/architecture.md](docs/architecture.md).

## What is where

| Path | What it is |
|---|---|
| `apps/web/` | The public website (Astro, fully static). |
| `packages/content/` | The content model: what a project file may contain, the **honesty rules**, safe Markdown rendering, and helpers. Shared with the admin and the publishing pipeline later. |
| `packages/design/` | The design system: colour/type tokens, components and self-hosted fonts. **Source of truth for styling.** |
| `demo-content/` | Demonstration projects and site settings, laid out exactly like the future public content repository. Everything in it is marked as demonstration data. |
| `tests/e2e/` | Browser tests (pages, filters, accessibility, honesty, downloads, no-JavaScript). |
| `design/` | Phase 1 design work (directions, mockups, design-system reference page). Historical; styling now lives in `packages/design`. |
| `docs/` | Architecture and decisions. |

## Everyday commands

Run these in this folder. Node.js 24 is required.

| Command | What it does |
|---|---|
| `npm install` | Installs dependencies exactly as locked (install scripts are disabled for safety). |
| `npm run dev` | Starts a local preview at <http://localhost:4321> that refreshes as files change. |
| `npm run build` | Builds the site into `apps/web/dist/`. **Fails if any project breaks a content rule.** |
| `npm test` | Runs the content-rule tests (fast). |
| `npm run test:e2e` | Runs the browser tests against the last build (uses Microsoft Edge locally). |
| `npm run verify` | Everything: type checks, tests, build, browser tests. |

## How content works

Each project is one folder:

```
projects/<web-address>/
  project.yaml   ← all project information (validated on every build)
  images/        ← PNG / JPG / WEBP / AVIF figures (SVG is not allowed)
  files/         ← public downloads (PDF, ZIP, CSV, STEP, KiCad, …)
```

Site-wide text (bio, headline, links, categories) is in `site.yaml`.

Unknown information is simply left out — empty fields are hidden on the site, never guessed. The build refuses content that claims more than it shows, for example a test marked "pass" without a measured value, or a "validated" board that was never fabricated.

In production the site is built from the public content repository instead of `demo-content/` (set `CONTENT_DIR`, `CONTENT_REPO` and `CONTENT_SHA`; see Phase 3).

## Security notes

- No secrets are ever stored in this repository. `.env` files and keys are ignored by Git.
- `.npmrc` pins exact versions and disables package install scripts.
- Every page has a strict Content-Security-Policy (only fingerprinted scripts may run); extra headers are in `apps/web/public/_headers`.
- Markdown in project text cannot inject HTML or scripts (tested against common attack payloads).
