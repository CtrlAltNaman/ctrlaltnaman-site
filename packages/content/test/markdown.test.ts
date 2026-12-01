import { describe, expect, it } from 'vitest';
import { renderMarkdown } from '../src/markdown';

describe('renderMarkdown — normal content', () => {
  it('renders paragraphs, emphasis, lists and tables', () => {
    const html = renderMarkdown('Hello **world**\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |');
    expect(html).toContain('<strong>world</strong>');
    expect(html).toContain('<li>one</li>');
    expect(html).toContain('<table>');
  });
  it('demotes headings so they sit below page headings', () => {
    expect(renderMarkdown('# Top\n\n## Next')).toMatch(/<h3>Top<\/h3>\s*<h4>Next<\/h4>/);
  });
  it('keeps safe links and hardens external ones', () => {
    const html = renderMarkdown('[datasheet](https://example.com/ds.pdf) and [mail](mailto:a@b.c)');
    expect(html).toContain('href="https://example.com/ds.pdf"');
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('href="mailto:a@b.c"');
  });
  it('returns an empty string for empty input', () => {
    expect(renderMarkdown(undefined)).toBe('');
  });
});

describe('renderMarkdown — hostile content is neutralised', () => {
  const payloads: [string, RegExp][] = [
    ['<script>alert(1)</script>', /<script/i],
    ['<img src=x onerror=alert(1)>', /<img|onerror/i],
    ['<iframe src="https://evil.example"></iframe>', /<iframe/i],
    ['[click](javascript:alert(1))', /javascript:/i],
    ['[click](JaVaScRiPt:alert(1))', /javascript:/i],
    ['[x](data:text/html;base64,PHNjcmlwdD4=)', /data:text/i],
    ['<a href="https://ok.example" onclick="alert(1)">x</a>', /onclick/i],
    ['<style>body{display:none}</style>', /<style/i],
    ['<svg onload=alert(1)>', /<svg|onload/i],
    ['![tracker](https://evil.example/pixel.png)', /<img/i],
    ['<details open ontoggle=alert(1)>', /ontoggle|<details/i],
    ['<form action="https://evil.example"><input></form>', /<form|<input/i],
  ];
  it.each(payloads)('neutralises %s', (input, forbidden) => {
    expect(renderMarkdown(input)).not.toMatch(forbidden);
  });
  it('prefixes ids so content cannot clobber page globals', () => {
    expect(renderMarkdown('Text[^1]\n\n[^1]: note')).not.toMatch(/id="(?!md-)/);
  });
});
