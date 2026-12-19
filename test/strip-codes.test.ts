import { describe, expect, it } from 'vitest';
import { INTERNAL_CODE, stripCodes } from '../src/contracts/format.ts';
import { loadContracts } from '../src/contracts/load.ts';

const strings = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];
const words = (text: string): string[] => text.match(/[^\s()|,.;:]+/g) ?? [];

const { openapi, asyncapi, cms } = loadContracts();
const before = strings([openapi, asyncapi, cms]);
const after = strings(stripCodes([openapi, asyncapi, cms]));
const changed = before.flatMap((text, i) => (text === after[i] ? [] : [[text, after[i]!] as const]));

describe('stripCodes', () => {
  it('leaves no internal code and drops no string', () => {
    expect(changed.length).toBeGreaterThan(0);
    expect(after.length).toBe(before.length);
    expect(after.filter((t) => INTERNAL_CODE.test(t))).toEqual([]);
  });

  it.each(changed)('keeps every other word of: %s', (from, to) => {
    const withoutCodes = from.replace(/\b(?:[A-Z]{3,}-\d{2}|ADR \d{4}|decision \d+)\b/g, '');
    expect(words(to)).toEqual(words(withoutCodes));
    const gaps = (text: string) => text.match(/\(\s*[,)]|,\s*[).;]|\s[,.;)]|\S {2,}\S/g);
    expect(gaps(to)).toEqual(gaps(from));
  });

  it('keeps text that only looks like a code', () => {
    const text = 'Trainset TS-01 at ESC-P2 (ISO-8601, 2 s), see (a, b)';
    expect(stripCodes(text)).toBe(text);
  });
});
