import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { DISCLAIMER, DISCLAIMER_ID } from '../../src/disclaimer.ts';

const files = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
const assets = readdirSync('dist/_astro');

describe.each(files)('%s', (file) => {
  const html = readFileSync(join('dist', file), 'utf8');
  const page = parse(html, { blockTextElements: { script: true, style: true } });

  // Decisions 142 and 147: one line in the page language, the other language absent.
  const en = file.startsWith('en/');
  const [own, other] = en ? [DISCLAIMER, DISCLAIMER_ID] : [DISCLAIMER_ID, DISCLAIMER];

  it('contains the disclaimer once, in the banner, in the page language', () => {
    expect(page.querySelector('html')?.getAttribute('lang')).toBe(en ? 'en' : 'id');
    expect(html.split(own).length - 1).toBe(1);
    expect(html).not.toContain(other);
    expect(page.querySelector('[data-testid=disclaimer]')?.text.trim()).toBe(own);
  });

  it('has one language menu per place, flag-only, named in the page language', () => {
    const buttons = page.querySelectorAll('[data-lang-menu] > button');
    expect(buttons.length).toBe(2);
    for (const b of buttons) expect(b.getAttribute('aria-label')).toBe(en ? 'Language: English' : 'Bahasa: Bahasa Indonesia');
    const items = page.querySelectorAll('[data-lang-menu] [role=menuitemradio]').slice(0, 2);
    expect(items.map((i) => [i.getAttribute('lang'), i.text.trim()])).toEqual([
      ['id', 'Bahasa Indonesia'],
      ['en', 'English'],
    ]);
    const ids = page.querySelectorAll('[id]').map((e) => e.id);
    expect(ids.length).toBe(new Set(ids).size);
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
