import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { AJV_OPTIONS } from '../scripts/check-asyncapi-examples.ts';

const platform = resolve(process.cwd(), '../platform');
const present = existsSync(platform);
if (!present) console.warn(`lint-drift: ${platform} not found, drift checks skipped`);

const read = (...p: string[]): string => readFileSync(resolve(...p), 'utf8');
const pkg = (root: string): { devDependencies: Record<string, string> } => JSON.parse(read(root, 'package.json'));

const lockVersions = (root: string, name: string): string[] => {
  const lock = parse(read(root, 'pnpm-lock.yaml')) as { snapshots: Record<string, { dependencies?: Record<string, string> }> };
  const cli = Object.entries(lock.snapshots).find(([k]) => k.startsWith('@asyncapi/cli@'));
  if (!cli) throw new Error(`no @asyncapi/cli snapshot in ${root}`);
  const resolved = cli[1].dependencies?.[name];
  if (!resolved) throw new Error(`@asyncapi/cli does not depend on ${name} in ${root}`);
  return [resolved.replace(/\(.*$/, '')];
};

const platformAjvOptions = (): unknown => {
  const src = read(platform, 'tools/check-asyncapi-examples.ts');
  const m = /new Ajv\(\s*(\{[^}]*\})\s*\)/.exec(src);
  if (!m) throw new Error('new Ajv({...}) literal not found in platform tool');
  return JSON.parse(m[1].replace(/([{,]\s*)([A-Za-z_]\w*)\s*:/g, '$1"$2":'));
};

describe.skipIf(!present)('lint toolchain drift vs ../platform', () => {
  for (const dep of ['@redocly/cli', '@asyncapi/cli', 'ajv', 'ajv-formats']) {
    it(`${dep} version matches`, () => {
      expect(pkg('.').devDependencies[dep]).toBe(pkg(platform).devDependencies[dep]);
    });
  }

  for (const dep of ['@asyncapi/parser', '@asyncapi/openapi-schema-parser']) {
    it(`${dep} resolved version (as used by @asyncapi/cli) matches`, () => {
      expect(lockVersions('.', dep)).toEqual(lockVersions(platform, dep));
    });
  }

  it('redocly.yaml equals platform redocly.yaml', () => {
    expect(parse(read('redocly.yaml'))).toEqual(parse(read(platform, 'redocly.yaml')));
  });

  it('AJV_OPTIONS equals the platform Ajv options', () => {
    expect(AJV_OPTIONS).toEqual(platformAjvOptions());
  });
});
