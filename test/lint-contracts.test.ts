import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { lintContracts, redoclyEnv } from '../scripts/lint-contracts.ts';
import { copyContracts, mutateYaml, realContracts } from './helpers.ts';

const SLOW = 60_000;

const runCli = (dir: string) =>
  spawnSync('node', ['scripts/lint-contracts.ts'], {
    env: { ...process.env, CONTRACTS_DIR: dir },
    encoding: 'utf8',
    timeout: SLOW,
  });

const firstOpenapiPayload = (doc: any): any => {
  const msg = Object.values<any>(doc.components.messages).find((m) =>
    String(m.payload?.schemaFormat ?? '').startsWith('application/vnd.oai.openapi'),
  );
  if (!msg) throw new Error('no message with an OpenAPI-format payload');
  return msg.payload;
};

describe('lintContracts', () => {
  it('turns off redocly telemetry and the update check', () => {
    expect(redoclyEnv).toEqual({ REDOCLY_TELEMETRY: 'off', REDOCLY_SUPPRESS_UPDATE_NOTICE: 'true' });
  });

  it('accepts the real contracts', async () => {
    expect(await lintContracts(realContracts())).toEqual([]);
  }, SLOW);

  it('rejects an invalid OpenAPI schema type and exits non-zero', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'openapi.yaml', (d) => {
      d.components.schemas.Snapshot.properties.seq.type = 'integr';
    });
    const problems = await lintContracts(dir);
    expect(problems.some((p) => /^redocly lint failed/.test(p))).toBe(true);
    const res = runCli(dir);
    expect(res.status).not.toBe(0);
    expect(res.stderr.length).toBeGreaterThan(0);
  }, SLOW);

  it('rejects a content API example that does not match its schema', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'cms/openapi.yaml', (d) => {
      delete d.components.examples.LandingPage.value.texts['hero.title'].en;
    });
    const problems = await lintContracts(dir);
    expect(problems.some((p) => /^redocly lint failed[^]*cms\/openapi\.yaml/.test(p))).toBe(true);
  }, SLOW);

  it('rejects a broken auth contract: OpenAPI, AsyncAPI and protobuf', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'auth/openapi.yaml', (d) => {
      d.components.schemas.Session.properties.state.type = 'strnig';
    });
    mutateYaml(dir, 'auth/asyncapi.yaml', (d) => {
      delete d.components.messages.userDisabled.examples[0].payload.user_id;
    });
    const proto = join(dir, 'auth/proto/mrt3d/auth/v1/auth.proto');
    writeFileSync(proto, readFileSync(proto, 'utf8').replace('rpc GetUser(GetUserRequest)', 'rpc GetUser(NoSuchRequest)'));
    const problems = await lintContracts(dir);
    for (const start of ['redocly lint failed', 'buf lint failed', 'asyncapi examples: userDisabled']) {
      expect(problems.some((p) => p.startsWith(start)), start).toBe(true);
    }
  }, SLOW);

  it('rejects an AsyncAPI delta example missing a required field', async () => {
    const dir = copyContracts();
    const openapi = parse(readFileSync(join(dir, 'openapi.yaml'), 'utf8'));
    mutateYaml(dir, 'asyncapi.yaml', (d) => {
      const required: string[] = openapi.components.schemas.Delta.required;
      const example = d.components.messages.delta.examples.find(
        (e: any) => e.payload && required.some((k) => k in e.payload),
      );
      if (!example) throw new Error('no delta example carrying a required field');
      delete example.payload[required.find((k) => k in example.payload)!];
    });
    const problems = await lintContracts(dir);
    expect(problems.some((p) => /^asyncapi examples:/.test(p))).toBe(true);
  }, SLOW);

  it('rejects a broken AsyncAPI structure (numeric channel address)', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'asyncapi.yaml', (d) => {
      const first = Object.keys(d.channels)[0];
      d.channels[first].address = 42;
    });
    const problems = await lintContracts(dir);
    expect(problems.some((p) => /^asyncapi validate failed/.test(p))).toBe(true);
  }, SLOW);

  it('rejects an unresolvable AsyncAPI payload $ref', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'asyncapi.yaml', (d) => {
      firstOpenapiPayload(d).schema.$ref = './openapi.yaml#/components/schemas/DoesNotExist';
    });
    const problems = await lintContracts(dir);
    expect(problems.some((p) => /^asyncapi validate failed/.test(p))).toBe(true);
  }, SLOW);

  it('rejects an invalid OpenAPI-format payload schema', async () => {
    const dir = copyContracts();
    mutateYaml(dir, 'asyncapi.yaml', (d) => {
      firstOpenapiPayload(d).schema = { type: 'strnig' };
    });
    const problems = await lintContracts(dir);
    expect(problems.some((p) => /^asyncapi validate failed/.test(p))).toBe(true);
  }, SLOW);

  it('exits non-zero naming the path when the directory is missing', () => {
    const res = runCli('/nonexistent/contracts-dir');
    expect(res.status).not.toBe(0);
    expect(res.stderr).toContain('/nonexistent/contracts-dir');
    expect(res.stderr).not.toContain('    at ');
  });
});
