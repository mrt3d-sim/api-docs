import { execFile } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractsDir } from '../src/contracts/load.ts';
import { checkAsyncapiExamples } from './check-asyncapi-examples.ts';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const bin = (name: string): string => join(root, 'node_modules/.bin', name);

const analyticsConfig = (): string => {
  const dir = join(root, 'node_modules/.asyncapi-analytics');
  const file = join(dir, 'analytics.json');
  if (!existsSync(file)) {
    mkdirSync(dir, { recursive: true });
    writeFileSync(file, '{"analyticsEnabled":"false","infoMessageShown":"true","userID":"local"}\n');
  }
  return file;
};

export const redoclyEnv = { REDOCLY_TELEMETRY: 'off', REDOCLY_SUPPRESS_UPDATE_NOTICE: 'true' } as const;

const run = (label: string, cmd: string, args: string[], env: NodeJS.ProcessEnv = {}): Promise<string[]> =>
  new Promise((done) => {
    execFile(
      cmd,
      args,
      { cwd: root, env: { ...process.env, ...env }, maxBuffer: 32 * 1024 * 1024 },
      (error, stdout, stderr) => {
        if (!error) return done([]);
        const output = `${stdout}${stderr}`.trim() || error.message;
        done([`${label} failed:\n${output}`]);
      },
    );
  });

export const lintContracts = async (dir: string): Promise<string[]> => {
  const abs = resolve(dir);
  const openapi = join(abs, 'openapi.yaml');
  const asyncapi = join(abs, 'asyncapi.yaml');
  const analytics = analyticsConfig();

  const problems = [
    ...(await run('redocly lint', bin('redocly'), ['lint', openapi, '--config', join(root, 'redocly.yaml')], redoclyEnv)),
    ...(await run('asyncapi validate', bin('asyncapi'), ['validate', asyncapi, '--fail-severity', 'warn'], {
      CI: 'true',
      ASYNCAPI_METRICS_CONFIG_PATH: analytics,
    })),
  ];
  try {
    problems.push(...checkAsyncapiExamples(asyncapi).map((m) => `asyncapi examples: ${m}`));
  } catch (error) {
    problems.push(`asyncapi examples: ${error instanceof Error ? error.message : String(error)}`);
  }
  return problems;
};

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dir = contractsDir(root);
  if (!existsSync(dir)) {
    console.error(`contracts directory not found: ${dir}`);
    process.exit(1);
  }
  const problems = await lintContracts(dir);
  for (const problem of problems) console.error(problem);
  process.exit(problems.length ? 1 : 0);
}
