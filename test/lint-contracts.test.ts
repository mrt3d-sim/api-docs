import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import { lintContracts } from '../scripts/lint-contracts.ts';
import { copyContracts, mutateYaml, realContracts } from './helpers.ts';

const SLOW = 60_000;

const runCli = (dir: string) =>
  spawnSync('node', ['scripts/lint-contracts.ts'], {
    env: { ...process.env, CONTRACTS_DIR: dir },
    encoding: 'utf8',
    timeout: SLOW,
  });

describe('lintContracts', () => {
  it('accepts the real contracts', async () => {
    expect(await lintContracts(realContracts())).toEqual([]);
  }, SLOW);

  it('rejects an invalid OpenAPI schema type and exits non-zero', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'openapi.yaml', (d) => {
      d.components.schemas.Snapshot.properties.seq.type = 'integr';
    });
    expect((await lintContracts(dir)).length).toBeGreaterThan(0);
    const res = runCli(dir);
    expect(res.status).not.toBe(0);
    expect(res.stderr.length).toBeGreaterThan(0);
  }, SLOW);

  it('rejects an AsyncAPI delta example missing a required field', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'asyncapi.yaml', (d) => {
      const msgs: Record<string, any> = { ...d.components?.messages };
      for (const [ch, def] of Object.entries<any>(d.channels ?? {})) {
        for (const [n, m] of Object.entries<any>(def.messages ?? {})) {
          if (!m.$ref) msgs[`${ch}.${n}`] = m;
        }
      }
      const delta = Object.entries(msgs).find(
        ([n, m]) => /delta/i.test(n) && m.examples?.[0]?.payload && typeof m.examples[0].payload === 'object',
      );
      if (!delta) throw new Error('no delta message example found');
      const payload = delta[1].examples[0].payload;
      const first = Object.keys(payload)[0];
      delete payload[first];
    });
    const res = await lintContracts(dir);
    expect(res.length).toBeGreaterThan(0);
  }, SLOW);

  it('rejects a broken AsyncAPI structure (numeric channel address)', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'asyncapi.yaml', (d) => {
      const first = Object.keys(d.channels)[0];
      d.channels[first].address = 42;
    });
    expect((await lintContracts(dir)).length).toBeGreaterThan(0);
  }, SLOW);

  it('exits non-zero naming the path when the directory is missing', () => {
    const res = runCli('/nonexistent/contracts-dir');
    expect(res.status).not.toBe(0);
    expect(res.stderr).toContain('/nonexistent/contracts-dir');
    expect(res.stderr).not.toContain('    at ');
  });
});
