import { describe, expect, it } from 'vitest';
import { INTERNAL_CODE, stripCodes } from '../src/contracts/format.ts';
import { loadGrpc } from '../src/contracts/grpc.ts';
import { loadContracts } from '../src/contracts/load.ts';

const strings = (v: unknown): string[] =>
  typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : [];
const words = (text: string): string[] => text.match(/[^\s()|,.;:]+/g) ?? [];

const { dir: _, ...docs } = loadContracts();
const before = strings(docs);
const after = strings(stripCodes(docs));
const changed = before.flatMap((text, i) => (text === after[i] ? [] : [[text, after[i]!] as const]));

describe('stripCodes', () => {
  it('leaves no internal code and drops no string', () => {
    expect(changed.length).toBeGreaterThan(0);
    expect(after.length).toBe(before.length);
    expect(after.filter((t) => INTERNAL_CODE.test(t))).toEqual([]);
  });

  it.each(changed)('keeps every other word of: %s', (from, to) => {
    const withoutCodes = from.replace(/\b(?:[A-Z]{3,}-\d{2}|ADR \d{4}|decisions? \d+(?: and \d+)?)\b/g, '');
    expect(words(to)).toEqual(words(withoutCodes));
    const gaps = (text: string) => text.match(/\(\s*[,)]|,\s*[).;]|\s[,.;)]|\S {2,}\S/g);
    expect(gaps(to)).toEqual(gaps(from));
  });

  it('leaves no internal code in the gRPC contract', () => {
    expect(strings(loadGrpc()).filter((t) => INTERNAL_CODE.test(t))).toEqual([]);
  });

  it('drops a citation of two decisions', () => {
    expect(stripCodes('Not content (decisions 176 and 257). Local only (decision 256).')).toBe('Not content. Local only.');
  });

  it('keeps text that only looks like a code', () => {
    const text = 'Trainset TS-01 at ESC-P2 (ISO-8601, 2 s), see (a, b)';
    expect(stripCodes(text)).toBe(text);
  });
});
