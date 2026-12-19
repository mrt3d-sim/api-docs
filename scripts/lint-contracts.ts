import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { contractsDir } from '../src/contracts/load.ts';
import { checkAsyncapiExamples } from './check-asyncapi-examples.ts';
import { validateAsyncapi } from './validate-asyncapi.ts';

const root = resolve(fileURLToPath(import.meta.url), '../..');
const bin = (name: string): string => join(root, 'node_modules/.bin', name);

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
  const openapi = ['openapi.yaml', 'cms/openapi.yaml', 'auth/openapi.yaml'].map((file) => join(abs, file));

  const problems = [
    ...(await run('redocly lint', bin('redocly'), ['lint', ...openapi, '--config', join(root, 'redocly.yaml')], redoclyEnv)),
    ...(await run('buf lint', bin('buf'), ['lint', join(abs, 'auth')])),
  ];
  for (const asyncapi of ['asyncapi.yaml', 'auth/asyncapi.yaml'].map((file) => join(abs, file))) {
    try {
      const found = await validateAsyncapi(asyncapi);
      if (found.length) problems.push(`asyncapi validate failed:\n${found.join('\n')}`);
    } catch (error) {
      problems.push(`asyncapi validate failed:\n${error instanceof Error ? error.message : String(error)}`);
    }
    try {
      problems.push(...checkAsyncapiExamples(asyncapi).map((m) => `asyncapi examples: ${m}`));
    } catch (error) {
      problems.push(`asyncapi examples: ${error instanceof Error ? error.message : String(error)}`);
    }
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
