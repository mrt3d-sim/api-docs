import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ContractsNotFoundError, contractsDir, loadContracts } from '../src/contracts/load.ts';

describe('contracts loader', () => {
  it('defaults to the committed copies in contracts/ as an absolute path', () => {
    const saved = process.env.CONTRACTS_DIR;
    delete process.env.CONTRACTS_DIR;
    try {
      expect(contractsDir()).toBe(resolve(process.cwd(), 'contracts'));
    } finally {
      if (saved !== undefined) process.env.CONTRACTS_DIR = saved;
    }
  });

  it('honours CONTRACTS_DIR', () => {
    const saved = process.env.CONTRACTS_DIR;
    process.env.CONTRACTS_DIR = 'some/rel';
    try {
      expect(contractsDir()).toBe(resolve('some/rel'));
    } finally {
      if (saved === undefined) delete process.env.CONTRACTS_DIR;
      else process.env.CONTRACTS_DIR = saved;
    }
  });

  it('parses every document', () => {
    const { openapi, asyncapi, cms, auth, authEvents, dir } = loadContracts();
    expect(String(openapi.openapi)).toMatch(/^3\.1/);
    for (const doc of [cms, auth]) expect(String(doc.openapi)).toMatch(/^3\.1/);
    for (const doc of [asyncapi, authEvents]) expect(String(doc.asyncapi)).toMatch(/^3\./);
    expect(dir).toBe(contractsDir());
  });

  it('throws ContractsNotFoundError naming the path', () => {
    expect(() => loadContracts('/nonexistent/contracts')).toThrow(ContractsNotFoundError);
    expect(() => loadContracts('/nonexistent/contracts')).toThrow('/nonexistent/contracts');
  });
});
