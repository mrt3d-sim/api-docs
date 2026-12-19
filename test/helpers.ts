import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parse, stringify } from 'yaml';
import { contractsDir } from '../src/contracts/load.ts';

export const realContracts = (): string => contractsDir();

export const copyContracts = (): string => {
  const dir = mkdtempSync(join(tmpdir(), 'api-docs-contracts-'));
  for (const file of ['openapi.yaml', 'asyncapi.yaml', 'cms/openapi.yaml']) {
    cpSync(join(realContracts(), file), join(dir, file));
  }
  return dir;
};

export const mutateYaml = (dir: string, file: string, mutate: (doc: any) => void): void => {
  const path = join(dir, file);
  const doc = parse(readFileSync(path, 'utf8'));
  mutate(doc);
  writeFileSync(path, stringify(doc));
};
