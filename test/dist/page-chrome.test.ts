import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { DISCLAIMER } from '../../src/disclaimer.ts';

const files = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
const assets = readdirSync('dist/_astro');

describe.each(files)('%s', (file) => {
  const html = readFileSync(join('dist', file), 'utf8');
  const page = parse(html, { blockTextElements: { script: true, style: true } });

  it('contains the disclaimer once, in the banner', () => {
    expect(html.split(DISCLAIMER).length - 1).toBe(1);
    expect(page.querySelector('[data-testid=disclaimer]')?.text.trim()).toBe(DISCLAIMER);
  });

  it('sets the theme inline in the head under the key "theme"', () => {
    const head = page.querySelector('head')!;
    expect(head.querySelectorAll('script:not([src])').some((s) => s.text.includes('localStorage.getItem') && s.text.includes("'theme'"))).toBe(true);
    expect(html).not.toContain('starlight-theme');
  });

  it('has a title without repeats and a description', () => {
    const parts = page.querySelector('title')!.text.split(' | ');
    expect(new Set(parts).size).toBe(parts.length);
    expect(page.querySelector('meta[name=description]')?.getAttribute('content')).toBeTruthy();
  });

  it('links only to stylesheets and scripts that were built', () => {
    const refs = [...page.querySelectorAll('link[rel=stylesheet]').map((l) => l.getAttribute('href')!), ...page.querySelectorAll('script[src]').map((s) => s.getAttribute('src')!)];
    expect(refs.length).toBeGreaterThan(0);
    expect(refs.filter((ref) => !existsSync(join('dist', ref)))).toEqual([]);
  });

  it('wraps every table in a focusable, labelled scroller', () => {
    for (const table of page.querySelectorAll('table')) {
      const wrapper = table.closest('.table-scroll');
      expect(wrapper?.getAttribute('role')).toBe('region');
      expect(wrapper?.getAttribute('tabindex')).toBe('0');
      expect(wrapper?.getAttribute('aria-label')).toBeTruthy();
    }
  });
});

describe('fonts', () => {
  it('ships Archivo and no other family', () => {
    const fonts = assets.filter((f) => /\.woff2?$/.test(f));
    expect(fonts.length).toBeGreaterThan(0);
    expect(fonts.filter((f) => !f.startsWith('archivo-'))).toEqual([]);
  });
});
