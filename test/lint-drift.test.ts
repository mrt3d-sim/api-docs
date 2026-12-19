import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { AJV_OPTIONS } from '../scripts/check-asyncapi-examples.ts';

const platform = resolve(process.cwd(), '../platform');
const present = existsSync(platform);
if (!present) console.warn(`lint-drift: ${platform} not found, drift checks skipped`);

const read = (...p: string[]): string => readFileSync(resolve(...p), 'utf8');
const pkg = (root: string): { devDependencies: Record<string, string | undefined> } => JSON.parse(read(root, 'package.json'));

const platformAjvOptions = (): unknown => {
  const src = read(platform, 'tools/check-asyncapi-examples.ts');
  const m = /new Ajv\(\s*(\{[^}]*\})\s*\)/.exec(src);
  if (!m) throw new Error('new Ajv({...}) literal not found in platform tool');
  return JSON.parse(m[1].replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":'));
};

describe.skipIf(!present)('lint toolchain drift vs ../platform', () => {
  it('neither repo lints AsyncAPI with @asyncapi/cli (decision 48)', () => {
    expect(pkg('.').devDependencies['@asyncapi/cli']).toBeUndefined();
    expect(pkg(platform).devDependencies['@asyncapi/cli']).toBeUndefined();
  });

  for (const dep of ['@bufbuild/buf', '@redocly/cli', '@asyncapi/parser', '@asyncapi/openapi-schema-parser', 'ajv', 'ajv-formats']) {
    it(`${dep} version matches`, () => {
      expect(pkg('.').devDependencies[dep]).toBe(pkg(platform).devDependencies[dep]);
    });
  }

  it('redocly.yaml equals platform redocly.yaml', () => {
    expect(parse(read('redocly.yaml'))).toEqual(parse(read(platform, 'redocly.yaml')));
  });

  it('AJV_OPTIONS equals the platform Ajv options', () => {
    expect(AJV_OPTIONS).toEqual(platformAjvOptions());
  });
});
