/**
 * LOCAL PREVIEW ONLY: serves a project's listed download files from this site
 * so the download list can be tested before GitHub is connected.
 * In production (CONTENT_REPO + CONTENT_SHA set) no routes are generated here
 * and downloads point at GitHub instead.
 * Only files explicitly listed in a project's `files:` are emitted — never a
 * directory listing, never an arbitrary path.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { readFile } from 'node:fs/promises';
import { fileFormat } from '@ctrlaltnaman/content';
import { loadContent, localFile } from '../../../../lib/content';
import { downloadsFromGitHub } from '../../../../lib/paths';

export const getStaticPaths = (async () => {
  if (downloadsFromGitHub) return [];
  const { projects } = await loadContent();
  return projects.flatMap((p) =>
    (p.data.files ?? [])
      .filter((f) => f.path)
      .map((f) => ({ params: { slug: p.id, name: f.path!.replace(/^files\//, '') }, props: { abs: localFile(p.id, f.path!), name: f.path! } })),
  );
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const { abs, name } = props as { abs: string; name: string };
  return new Response(await readFile(abs), { headers: { 'Content-Type': fileFormat(name).mime } });
};
