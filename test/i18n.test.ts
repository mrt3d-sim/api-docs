import { describe, expect, it } from 'vitest';
import { LANGS, UI, langOf, pathIn } from '../src/i18n.ts';

describe('locale paths', () => {
  it('reads the locale from the path', () => {
    expect(langOf('/')).toBe('id');
    expect(langOf('/guides/architecture/')).toBe('id');
    expect(langOf('/en')).toBe('en');
    expect(langOf('/en/reference/rest/')).toBe('en');
    expect(langOf('/engine/')).toBe('id');
  });

  it('maps a page to the same page in the other locale', () => {
    expect(pathIn('/', 'en')).toBe('/en/');
    expect(pathIn('/guides/mock-modes/', 'en')).toBe('/en/guides/mock-modes/');
    expect(pathIn('/en/guides/mock-modes/', 'id')).toBe('/guides/mock-modes/');
    expect(pathIn('/en/', 'id')).toBe('/');
    expect(pathIn('/en', 'id')).toBe('/');
    expect(pathIn('/en/reference/rest/', 'en')).toBe('/en/reference/rest/');
    expect(pathIn('/reference/rest/', 'id')).toBe('/reference/rest/');
  });
});

describe('UI strings', () => {
  it('has every key in both languages, with the DESIGN copy', () => {
    expect(Object.keys(UI.id).sort()).toEqual(Object.keys(UI.en).sort());
    expect(LANGS.map((l) => [UI[l].light, UI[l].dark, UI[l].system].join(' / '))).toEqual([
      'Terang / Gelap / Ikuti sistem',
      'Light / Dark / Match system',
    ]);
    expect(UI.id.disclaimer).toBe('Konsep/demo — bukan produk resmi MRT Jakarta; data disimulasikan.');
    expect(UI.en.disclaimer).toBe('Concept/demo — not an official MRT Jakarta product; data simulated.');
  });
});
