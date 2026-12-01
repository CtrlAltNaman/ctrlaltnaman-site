// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { THEME_INIT } from './theme-init.mjs';

// Astro hashes the scripts it bundles, but not hand-written is:inline scripts.
const themeInitHash = `sha256-${createHash('sha256').update(THEME_INIT).digest('base64')}`;

const repoRoot = fileURLToPath(new URL('../../', import.meta.url));

// Canonical site address. Replaced by the real workers.dev / custom domain at deployment.
const SITE_URL = process.env.SITE_URL ?? 'https://www.ctrlaltnaman.workers.dev';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  trailingSlash: 'always',
  // Keep pre-v7 whitespace behaviour: lossless compression, no JSX whitespace rules.
  compressHTML: true,
  build: {
    format: 'directory',
    // Small stylesheets are still emitted as files so the CSP never needs 'unsafe-inline'.
    inlineStylesheets: 'never',
    assets: '_astro',
  },
  // No code highlighting: Shiki's inline styles would need 'unsafe-inline' in the CSP.
  markdown: { syntaxHighlight: false },
  image: {
    // Only local images are processed; remote images are never fetched at build time.
    domains: [],
    remotePatterns: [],
  },
  security: {
    // Astro adds a per-page Content-Security-Policy <meta> with hashes for every
    // script and style it emits. Header-only directives (frame-ancestors etc.)
    // are set in public/_headers.
    csp: {
      algorithm: 'SHA-256',
      directives: [
        "default-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        "connect-src 'self'",
        "form-action 'self'",
        "base-uri 'none'",
        "object-src 'none'",
      ],
      scriptDirective: { hashes: [/** @type {`sha256-${string}`} */ (themeInitHash)] },
    },
  },
  vite: {
    // Content (demo-content/ or the fetched public content repo) lives outside this app.
    server: { fs: { allow: [repoRoot] } },
    build: { sourcemap: false },
  },
});
