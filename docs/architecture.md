# CtrlAltNaman — Architecture

Status: **approved at Checkpoint 1 (2026-12-01)**, with the decisions recorded below.
Facts about third-party free tiers were checked against official documentation in December 2026; re-check them before relying on them later.

## 1. Shape of the system

```
 VISITORS
    │
    ▼
 www.<account>.workers.dev           Worker "site"
    • pre-built pages, CSS, images   (no server code)
    • /api/contact → Turnstile → rate limit → email → owner's inbox
    ▲
    │ deploy — only if the build passes; otherwise the last good version stays live
    │
 Workers Builds ◄── code ── ctrlaltnaman-site     PUBLIC  · all source code · no bot can write
    ▲
    │ deploy hook, fired on every push
    │
 ctrlaltnaman-content                             PUBLIC  · published projects + Release downloads
    ▲
    │ "publish" workflow (GitHub Actions · App "Publisher": this repo only)
    │
 ctrlaltnaman-vault                               PRIVATE · drafts · private files · archive · history
    ▲
    │ App "Admin": vault repo only, cannot edit workflows
    │
 admin.<account>.workers.dev         Worker "admin"
    • sign-in (GitHub + passkey) · dashboard · editor · uploads · preview
    ▲
   OWNER
```

Core properties:

1. **Drafts cannot leak from the public site** — it is built only from `ctrlaltnaman-content`, where drafts do not exist.
2. **The public site has almost no server code** — only the contact endpoint runs code. Static requests are free, unlimited and do not count against the Worker quota.
3. **Admin credentials cannot touch site code or the public repo directly.** Only the publish workflow (running pinned code from the site repo) writes to the public repo.
4. **Broken content cannot take the site down** — every build validates every project against the schema; a failed build deploys nothing.
5. **No database.** Git is the content store and the audit log. A small Durable Object holds admin sessions and login rate-limit counters only.
6. **Heavy file work runs in GitHub Actions**, not in Workers (Workers Free: 10 ms CPU and 128 MB memory per request).

## 2. Stack

| Layer | Choice |
|---|---|
| Framework | Astro 6 + TypeScript (static public site; server-rendered admin) |
| Styling | Plain CSS with design tokens (no Tailwind) |
| Client JS | Vanilla TypeScript only where needed (filters, theme, uploads) |
| Hosting | Cloudflare Workers + static assets (Free plan) |
| CI/CD | Workers Builds + deploy hook |
| GitHub writes | Two GitHub Apps (Admin → vault only; Publisher → content repo only) |
| Processing | GitHub Actions in the vault repo |
| Spam protection | Cloudflare Turnstile |
| Email (no domain) | Resend free tier, testing sender → owner's own inbox |
| Tests | Vitest, Playwright + axe, Lighthouse CI, OWASP ZAP, gitleaks, osv-scanner, CodeQL |

## 3. Repositories

| Repo | Visibility | Contents | Writers |
|---|---|---|---|
| `ctrlaltnaman-site` | Public | All code, schemas, tests, docs, design system, publish pipeline code | Owner only |
| `ctrlaltnaman-vault` | Private | Source of truth: every project (draft / published / archived), private files, originals | Owner + Admin App (Contents, Actions; **no Workflows permission**) |
| `ctrlaltnaman-content` | Public | Published projects only; large downloads as GitHub Release assets | Owner + Publisher App (via the vault's publish workflow) |

**Created 2026-12-01** under `github.com/CtrlAltNaman`. Settings applied to all three: Actions token read-only by default, only GitHub-owned Actions allowed, Actions cannot approve pull requests, Dependabot alerts on, wiki/projects off. Public repos (site, content) also have secret scanning + push protection, approval required for outside contributors' workflow runs, and a `protect-main` ruleset (main cannot be deleted or force-pushed).

**Known gap:** on GitHub Free, private repositories cannot have rulesets, so the vault's `main` branch is not protected against force-push or deletion (GitHub returns "Upgrade to GitHub Pro"). Mitigations: only the owner and the Admin App can write; regular offline mirror backups (`git clone --mirror`, documented in the handover). Fix: GitHub Pro, which is free with the GitHub Student Developer Pack.

Per-project folder: `projects/<slug>/project.yaml`, `images/`, `files/` (≤ 25 MB each). Larger files → GitHub Releases (≤ 2 GiB per file, no bandwidth cap). Git LFS is not used.

## 4. Admin authentication (card-free design)

Cloudflare Access was the first choice, but its free Zero Trust plan requires a payment card. Per the owner's decision, the admin uses a card-free design instead:

1. **Sign in with GitHub** — a GitHub OAuth App with *no scopes* (identity only). PKCE + `state`. Only the owner's numeric GitHub account ID is accepted. The GitHub token is used once to read identity, then discarded.
2. **Passkey (WebAuthn)** — Windows Hello / phone / security key, required on every sign-in. Public keys live in config. New passkeys can be enrolled only while "enrollment mode" is switched on from the Cloudflare dashboard.
3. **Session** — random ID in a `__Host-` cookie (`Secure`, `HttpOnly`, `SameSite=Strict`); stored server-side in a Durable Object; 8 h absolute / 60 min idle expiry; "sign out everywhere".
4. **Abuse controls** — per-IP rate limiting and temporary lockout on sign-in routes; uniform error responses; `noindex`.
5. **CSRF** — `SameSite=Strict` + `Origin` check + JSON-only API.
6. **Defence in depth** — every admin request re-validates the session server-side; no third-party scripts in the admin; strict CSP.
7. **Recovery** — a second passkey on another device; break-glass by re-enabling enrollment mode from the Cloudflare dashboard. The root of trust is the owner's GitHub and Cloudflare accounts, both protected with passkeys/2FA and offline recovery codes.

Trade-off vs Cloudflare Access: the sign-in pages are reachable from the internet, so they are hardened and rate-limited rather than hidden behind a login wall.

## 5. Publishing lifecycle

```
 UPLOAD ─► DRAFT (vault) ─► REVIEW ─► PUBLISHED (vault + content + live site)
               ▲                            │
               │ restore                    │ unpublish / archive
               └──── ARCHIVED (vault) ◄─────┘
 DELETE: only from Draft/Archived · typed confirmation · recoverable from vault history
```

- Files are **private by default**; each must be explicitly marked public.
- The publish review screen lists every file that will become public, with size and format.
- **Publishing is effectively permanent**: public Git history and downloads persist after unpublishing.
- Uploaded EDA source files are never parsed on the server; previews come from exported images/PDFs.

## 6. Costs

Baseline: **₹0/month, no payment card anywhere.**

| Service | Free allowance | Card needed? |
|---|---|---|
| Cloudflare Workers (+ static assets, Durable Objects SQLite) | 100k dynamic req/day; static unlimited; DO 5 GB | No |
| Workers Builds | 3,000 build-min/month | No |
| Turnstile | Unlimited | No |
| GitHub Free | Public Actions free; private ≈ US$12 compute/month; Releases 2 GiB/file | No (keep spending limit $0) |
| Resend | 100/day, 3,000/month | No |
| Domain (deferred) | — | Purchase decision later |

## 7. Decision log

| # | Date | Decision | Notes |
|---|---|---|---|
| D1 | 2026-12-01 | Architecture approved as above | Checkpoint 1 |
| D2 | 2026-12-01 | Avoid payment cards; no Cloudflare Access | Admin uses GitHub sign-in + passkey (section 4) |
| D3 | 2026-12-01 | No custom domain for now | Site on `workers.dev`; contact email via Resend testing sender; revisit before wider sharing |
| D4 | 2026-12-01 | `ctrlaltnaman-site` will be public | Free code/secret scanning, unlimited Actions; no licence file = all rights reserved; commits use GitHub's no-reply email |
| D5 | 2026-12-01 | Visual direction A "Sheet", refined | Newsreader for long text, hatching for not-done states; system now in `packages/design/` |
| D6 | 2026-12-01 | Homepage headline keeps "Schematic / Layout / Fabrication / Bring-up" | The brief states practical manufacturing, assembly and testing experience |
| D7 | 2026-12-01 | Record panel (fabricated / validated counts) only appears once ≥ 1 board is fabricated | Avoids showing a row of zeros |
| D8 | 2026-12-01 | `NS-` project numbers and C1–C4 complexity classes | Both editable in `site.yaml` |
| D9 | 2026-12-01 | Astro 7.4 (current major) with TypeScript 6 | `@astrojs/check` does not yet support TypeScript 7 |
| D10 | 2026-12-01 | Content model = one `project.yaml` per project with Markdown fields; honesty rules enforced by the schema | `packages/content/src/schema.ts` |
| D11 | 2026-12-01 | Three repos created and hardened; commits use the GitHub no-reply address | Vault branch protection needs GitHub Pro (see §3) |

## 8. Phase status

| Phase | Status |
|---|---|
| 0 · Research & architecture | Done — Checkpoint 1 approved |
| 1 · Design | Done — Checkpoint 2 approved |
| 2 · Public site with demonstration data | Done (2026-12-01): homepage, projects (search, 7 filters, 4 sorts, shareable links), project pages, 404, themes, responsive layout. Contact form shown as a disabled preview until Phase 5. |
| 3 · Repositories, GitHub Apps, publishing pipeline | Next — ends at Checkpoint 3 |

Phase 2 verification: 56 content-rule unit tests; 94 browser tests (desktop + phone) including axe WCAG 2.2 AA scans of every page in both themes, CSP checks, overflow checks, honesty/demo labelling, downloads, no-JavaScript fallback; `astro check` 0 errors; `npm audit` 0 vulnerabilities.

## 9. Open items to verify during implementation

- Whether Cloudflare's Workers rate-limiting binding is on the free plan (fallback: the Durable Object already planned).
- Exact streaming approach for admin uploads within the 10 ms CPU limit.
- Durable Object per-object storage limit on the free plan (docs disagree: 1 GB vs 10 GB; either is far above need).
