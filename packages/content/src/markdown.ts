/**
 * Markdown → safe HTML for text written in the admin (overview, decisions…).
 *
 * Defence in depth — every layer alone would stop script injection:
 *   1. remark-rehype runs without `allowDangerousHtml`, so raw HTML in the
 *      Markdown is dropped instead of passed through.
 *   2. rehype-sanitize applies a strict allowlist of tags, attributes and URL
 *      protocols (no images, iframes, styles, event handlers or javascript:).
 *   3. The site's Content-Security-Policy blocks inline scripts anyway.
 * Headings are demoted (# → h3, ## → h4 …) so text cannot break the page outline.
 */
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkRehype from 'remark-rehype';
import rehypeSanitize, { type Options as SanitizeSchema } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import type { Root, Element } from 'hast';

const ALLOWED_TAGS = [
  'p', 'br', 'strong', 'em', 'del', 'code', 'pre', 'blockquote', 'hr',
  'ul', 'ol', 'li', 'a', 'h3', 'h4', 'h5', 'h6', 'sup', 'sub',
  'table', 'thead', 'tbody', 'tr', 'th', 'td',
];

const schema: SanitizeSchema = {
  tagNames: ALLOWED_TAGS,
  attributes: {
    a: ['href', 'title'],
    th: ['align'],
    td: ['align'],
    ol: ['start'],
    code: [['className', /^language-[a-z0-9-]+$/]],
  },
  protocols: { href: ['http', 'https', 'mailto'] },
  strip: ['script', 'style', 'iframe', 'object', 'embed', 'template'],
  clobberPrefix: 'md-',
  clobber: ['id', 'name'],
};

/** Shift h1→h3, h2→h4 … (capped at h6) so Markdown sits below page headings. */
function demoteHeadings() {
  return (tree: Root) => {
    const visit = (node: Root | Element) => {
      for (const child of node.children) {
        if (child.type !== 'element') continue;
        const m = /^h([1-6])$/.exec(child.tagName);
        if (m) child.tagName = `h${Math.min(6, Number(m[1]) + 2)}`;
        visit(child);
      }
    };
    visit(tree);
  };
}

/** External links open in the same tab but never leak the referrer. */
function hardenLinks() {
  return (tree: Root) => {
    const visit = (node: Root | Element) => {
      for (const child of node.children) {
        if (child.type !== 'element') continue;
        if (child.tagName === 'a' && typeof child.properties?.href === 'string' && /^https?:/i.test(child.properties.href)) {
          child.properties.rel = ['noopener', 'noreferrer'];
        }
        visit(child);
      }
    };
    visit(tree);
  };
}

const processor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: false })
  .use(demoteHeadings)
  .use(rehypeSanitize, schema)
  .use(hardenLinks)
  .use(rehypeStringify)
  .freeze();

/** Render trusted-structure, untrusted-content Markdown to sanitised HTML. */
export function renderMarkdown(source: string | undefined | null): string {
  if (!source) return '';
  return String(processor.processSync(source));
}
