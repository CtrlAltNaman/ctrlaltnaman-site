/**
 * Content collections. Content lives OUTSIDE this app:
 *   - local development / Phase 2: <repo>/demo-content
 *   - production (Phase 3): the public content repository, fetched into
 *     <repo>/.content at build time and selected with CONTENT_DIR.
 * Drafts never exist in either place, so they cannot reach the public site.
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { createProjectSchema, siteSchema } from '@ctrlaltnaman/content/schema';
import { contentUrl } from './lib/paths';

const projects = defineCollection({
  loader: glob({
    pattern: '*/project.yaml',
    base: new URL('projects/', contentUrl),
    // The folder name is the project's URL slug: projects/<slug>/project.yaml
    generateId: ({ entry }) => entry.split('/')[0] ?? entry,
  }),
  schema: ({ image }) => createProjectSchema({ image: () => image() }),
});

const site = defineCollection({
  loader: glob({ pattern: 'site.yaml', base: contentUrl, generateId: () => 'site' }),
  schema: siteSchema,
});

export const collections = { projects, site };
