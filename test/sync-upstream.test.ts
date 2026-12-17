import { spawnSync } from 'node:child_process';
import { appendFileSync, cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const run = (cwd: string, ...args: string[]) =>
  spawnSync('node', ['scripts/sync-upstream.ts', ...args], { cwd, encoding: 'utf8' });

describe('sync-upstream', () => {
  const org = mkdtempSync(join(tmpdir(), 'api-docs-sync-'));
  const app = join(org, 'api-docs');
  afterAll(() => rmSync(org, { recursive: true, force: true }));

  it('--check passes against the siblings', () => {
    const r = run('.', '--check');
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
  });

  it('fails on drift, repairs it, and skips an absent ../assets', () => {
    cpSync('scripts/sync-upstream.ts', join(app, 'scripts/sync-upstream.ts'), { recursive: true });
    cpSync('src/assets/brand', join(app, 'src/assets/brand'), { recursive: true });
    cpSync('src/styles/tokens.css', join(app, 'src/styles/tokens.css'));
    mkdirSync(join(org, 'platform/design'), { recursive: true });
    cpSync('src/styles/tokens.css', join(org, 'platform/design/tokens.css'));
    expect(run(app, '--check').status).toBe(0);

    appendFileSync(join(app, 'src/styles/tokens.css'), '/* local edit */\n');
    const drift = run(app, '--check');
    expect(drift.status).toBe(1);
    expect(drift.stderr).toContain('drift');

    const sync = run(app);
    expect(sync.status).toBe(0);
    expect(sync.stdout).toContain('skipping');
    expect(run(app, '--check').status).toBe(0);

    rmSync(join(org, 'platform'), { recursive: true });
    expect(run(app, '--check').status).toBe(1);
  });
});
