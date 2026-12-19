import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { INTERNAL_CODE } from '../../src/contracts/format.ts';
import { contractsDir, loadContracts } from '../../src/contracts/load.ts';
import { REST_APIS } from '../../src/contracts/rest-apis.ts';
import { DISCLAIMER } from '../../src/disclaimer.ts';

describe.each(REST_APIS)('OpenAPI download of $slug', ({ doc, dir = '' }) => {
  const yaml = readFileSync(join('dist', dir, 'openapi.yaml'), 'utf8');

  it('is the contract file, with the disclaimer', () => {
    expect(yaml).toBe(readFileSync(join(contractsDir(), dir, 'openapi.yaml'), 'utf8'));
    expect(yaml).toContain(DISCLAIMER);
  });

  it('has the same document as JSON', () => {
    expect(JSON.parse(readFileSync(join('dist', dir, 'openapi.json'), 'utf8'))).toEqual(loadContracts()[doc]);
  });
});

describe('internal codes', () => {
  const pages = readdirSync('dist', { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));

  it.each(pages)('%s shows none', (page) => {
    expect(INTERNAL_CODE.exec(readFileSync(join('dist', page), 'utf8'))?.[0]).toBeUndefined();
  });
});
