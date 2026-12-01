import path from 'node:path';
import { pathToFileURL } from 'node:url';

/** Repository root (apps/web is two levels down). */
export const repoRoot = path.resolve(process.cwd(), '../..');

/**
 * Where content is read from. CONTENT_DIR may point at the fetched public
 * content repository; otherwise the bundled demonstration content is used.
 */
export const contentDir = path
  .resolve(repoRoot, process.env.CONTENT_DIR ?? 'demo-content')
  .split(path.sep)
  .join('/');

/** The same folder as a file:// URL (Windows drive letters are not URL schemes). */
export const contentUrl = pathToFileURL(`${contentDir}/`);

/**
 * Where public downloads are served from.
 *  - CONTENT_REPO + CONTENT_SHA set (production): GitHub, pinned to the exact commit that was built.
 *  - otherwise (local preview): this site's /files/ route.
 */
export const contentRepo = process.env.CONTENT_REPO; // e.g. "owner/ctrlaltnaman-content"
export const contentSha = process.env.CONTENT_SHA; // full 40-char commit SHA
export const downloadsFromGitHub = Boolean(contentRepo && contentSha && /^[0-9a-f]{40}$/.test(contentSha));
