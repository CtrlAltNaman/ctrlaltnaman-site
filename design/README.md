# Design — Phase 1

Open `index.html` in a browser (double-click it). It links to everything below.

> **Note (Phase 2):** the production styling now lives in `packages/design/` and has moved on slightly (e.g. mobile table wrapping, title-block link). This folder is the approved Phase 1 record.

## Chosen direction

**A "Sheet", refined** (decision D5, 2026-12-01): drawing-office brutalism, plus Newsreader for long reading text and hatching for "not done / not verified" states.

## Contents

| Path | What it is |
|---|---|
| `system/tokens.css` | Design tokens — colour (light + dark), type scale, spacing, grid, rules, motion. **Single source of truth**; Phase 2 copies it unchanged. |
| `system/base.css` | Fonts, reset, reading typography, utilities. |
| `system/components.css` | Public-site components (frame, nav, tags, status, specs, register, figures, decisions, tables, stack-up, files, forms, alerts, filters, title block). |
| `system/admin.css` | Admin layout and admin-only components. |
| `system/index.html` | Design-system reference page: principles, tokens, every component and state. |
| `mockups/home.html` | Homepage. |
| `mockups/projects.html` + `projects.js` | Project list with working search, 7 filters, 4 sort orders, shareable filter links. |
| `mockups/project.html` + `project.js` | Full project page with every documentation section. |
| `mockups/admin.html` | Admin overview (mock data). |
| `mockups/admin-editor.html` | Admin project editor, uploads, publish review, delete confirmation (mock data). |
| `directions/` | The three original directions (archive). |
| `theme.js` | Light/dark switch: saved choice → operating-system preference. |

## Rules (summary — full version on `system/index.html`)

1. Every page is a drawing sheet: 12-column grid, lettered zones, title block.
2. Monochrome. Red ("redline") only for revisions, attention, demo/placeholder, destructive actions and focus.
3. Status is honest: solid = done/verified, hatched = not done/not verified, red = problem — always with words.
4. Archivo for structure, Newsreader for reading, B612 Mono for data.
5. Square corners, rules instead of shadows; no gradients, glows or decorative icons.

## Verification done (2026-12-01)

- Rendered in Microsoft Edge (headless) at 1440 px, 390 px and 360 px, light and dark: no horizontal overflow, no script errors.
- axe-core 4.14 (WCAG 2.0/2.1/2.2 A + AA rules): 0 violations on all mockups in both themes. Contrast over hatched areas needs manual review; token contrast was computed separately (all text ≥ 4.5:1).
- Projects filters: 18/18 automated functional checks pass (filters, counts, search, sort, shareable links, keyboard, mobile panel).

## Fonts

Self-hosted from `fonts/`, SIL Open Font License 1.1 (licence texts alongside), Latin subset.

| Font | Status |
|---|---|
| Archivo (variable), Newsreader (variable), B612 Mono | **In use** |
| Host Grotesk, IBM Plex Mono, Martian Mono | Used only by the archived directions B and C; delete with them after Checkpoint 2 |
