import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { DISCLAIMER, DISCLAIMER_ID } from '../../src/disclaimer.ts';

const FORBIDDEN = /\bofficial\b|\bresmi\b|real-time data|live data|operational use/i;

const htmlFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return htmlFiles(p);
    return e.name.endsWith('.html') ? [p] : [];
  });

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const variants = [DISCLAIMER, DISCLAIMER_ID].flatMap((d) => [d, escapeHtml(d), JSON.stringify(d).slice(1, -1)]);

describe('dist copy (NFR-23)', () => {
  const files = htmlFiles('dist');

  it('finds built pages', () => {
    expect(files.length).toBeGreaterThan(5);
  });

  it.each(files)('%s has no official-product or live-data wording outside the disclaimer', (file) => {
    let text = readFileSync(file, 'utf8');
    for (const v of variants) text = text.split(v).join('');
    const m = FORBIDDEN.exec(text);
    const snippet = m ? text.slice(Math.max(0, m.index - 60), m.index + 80) : '';
    expect(m, `${file}: ...${snippet}...`).toBeNull();
  });

  it('has the icon that every page names', () => {
    expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/favicon.svg"');
    expect(existsSync('dist/favicon.svg')).toBe(true);
  });

  it('serves /healthz with ok', () => {
    expect(existsSync('dist/healthz')).toBe(true);
    expect(readFileSync('dist/healthz', 'utf8').trim()).toBe('ok');
  });
});
