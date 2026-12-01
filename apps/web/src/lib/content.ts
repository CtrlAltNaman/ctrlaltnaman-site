/**
 * One place that loads and checks all content for the pages.
 * Any problem throws, which fails the build — the live site is never replaced
 * by a broken one.
 */
import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { statSync } from 'node:fs';
import path from 'node:path';
import { crossCheck, sortProjects, fileFormat, type Site } from '@ctrlaltnaman/content';
import { contentDir, contentRepo, contentSha, downloadsFromGitHub } from './paths';

export type ProjectEntry = CollectionEntry<'projects'>;

let cache: Promise<{ site: Site; projects: ProjectEntry[] }> | undefined;

export function loadContent() {
  cache ??= (async () => {
    const siteEntry = await getEntry('site', 'site');
    if (!siteEntry) throw new Error(`site.yaml not found in ${contentDir}`);
    const site = siteEntry.data;
    const projects = sortProjects(await getCollection('projects'));
    const errors = crossCheck(projects, site);
    // Every file a project lists must exist (for local files) before we link to it.
    for (const p of projects) {
      for (const f of p.data.files ?? []) {
        if (f.path && !fileExists(p.id, f.path)) errors.push(`${p.id}: listed file ${f.path} does not exist`);
      }
    }
    if (errors.length) throw new Error(`Content check failed:\n  - ${errors.join('\n  - ')}`);
    return { site, projects };
  })();
  return cache;
}

function absolute(slug: string, rel: string) {
  return path.join(contentDir, 'projects', slug, rel);
}

function fileExists(slug: string, rel: string) {
  try { return statSync(absolute(slug, rel)).isFile(); } catch { return false; }
}

export const projectHref = (slug: string) => `/projects/${slug}/`;

/** Resolve a project's download list into links, labels and real sizes. */
export function downloads(entry: ProjectEntry) {
  return (entry.data.files ?? []).map((f) => {
    const target = f.path ?? f.url!;
    const fmt = fileFormat(target);
    let href: string;
    let size = f.size;
    if (f.url) href = f.url;
    else if (downloadsFromGitHub) href = `https://github.com/${contentRepo}/raw/${contentSha}/projects/${entry.id}/${f.path}`;
    else href = `/files/${entry.id}/${f.path}`;
    if (f.path) size = statSync(absolute(entry.id, f.path)).size; // measured, never typed
    return { ...f, href, size, format: fmt.label, name: fmt.name, host: f.url || downloadsFromGitHub ? 'GitHub' : 'Local preview' };
  });
}

export function localFile(slug: string, rel: string) {
  return absolute(slug, rel);
}
