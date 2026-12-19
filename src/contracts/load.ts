import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parse } from 'yaml';

export type OpenApiDoc = Record<string, unknown>;
export type AsyncApiDoc = Record<string, unknown>;

export interface Contracts {
  openapi: OpenApiDoc;
  asyncapi: AsyncApiDoc;
  /** The content API of `cms`, a service separate from the simulation. */
  cms: OpenApiDoc;
  /** The identity service `auth`, and the account events it publishes. */
  auth: OpenApiDoc;
  authEvents: AsyncApiDoc;
  dir: string;
}

export class ContractsNotFoundError extends Error {
  readonly path: string;

  constructor(path: string) {
    super(`contracts not found: ${path} (CONTRACTS_DIR, default ./contracts)`);
    this.name = 'ContractsNotFoundError';
    this.path = path;
  }
}

export const contractsDir = (base: string = process.cwd()): string =>
  resolve(base, process.env.CONTRACTS_DIR ?? 'contracts');

const readYaml = (path: string): Record<string, unknown> => {
  if (!existsSync(path)) throw new ContractsNotFoundError(path);
  return parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
};

export const loadContracts = (dir: string = contractsDir()): Contracts => {
  const abs = resolve(dir);
  if (!existsSync(abs)) throw new ContractsNotFoundError(abs);
  return {
    openapi: readYaml(join(abs, 'openapi.yaml')),
    asyncapi: readYaml(join(abs, 'asyncapi.yaml')),
    cms: readYaml(join(abs, 'cms/openapi.yaml')),
    auth: readYaml(join(abs, 'auth/openapi.yaml')),
    authEvents: readYaml(join(abs, 'auth/asyncapi.yaml')),
    dir: abs,
  };
};
