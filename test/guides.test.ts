import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Ajv } from 'ajv';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { contractsDir, loadContracts } from '../src/contracts/load.ts';
import { listOperations } from '../src/contracts/model.ts';

const GUIDES = ['getting-started', 'architecture', 'mock-modes', 'demo-controls'];
const PORTS = new Set([8080, 8081, 4321, 4322, 5173, 5174, 5672, 15672, 5432]);
const guidesDir = join(process.cwd(), 'src/content/docs/guides');
const makefile = join(contractsDir(), '..', 'Makefile');
const hasPlatform = existsSync(makefile) && existsSync(join(contractsDir(), 'openapi.yaml'));
if (!hasPlatform) console.warn('guides.test: ../platform not found, skipping platform-dependent checks');

const source = (name: string): string => readFileSync(join(guidesDir, `${name}.md`), 'utf8');

const shLines = (md: string): string[] => {
  const lines: string[] = [];
  for (const m of md.matchAll(/```sh\n([\s\S]*?)```/g)) {
    const joined = (m[1] ?? '').replace(/\\\n\s*/g, ' ');
    lines.push(...joined.split('\n').map((l) => l.trim()).filter(Boolean));
  }
  return lines;
};

const ARG_FLAGS = new Set(['-C', '-f', '-j', '-I']);

export const makeTargets = (line: string): string[] => {
  const targets: string[] = [];
  for (const seg of line.split(/\bmake\b/).slice(1)) {
    const tokens = seg.trim().split(/\s+/);
    for (let k = 0; k < tokens.length; k += 1) {
      const t = tokens[k] ?? '';
      if (ARG_FLAGS.has(t)) k += 1;
      else if (!t.startsWith('-') && !t.includes('=') && /^[\w-]+$/.test(t)) {
        targets.push(t);
        break;
      }
    }
  }
  return targets;
};

export type DataBody = { kind: 'none' } | { kind: 'ok'; body: string } | { kind: 'bad'; reason: string };

export const parseDataBody = (line: string): DataBody => {
  const flag = line.match(/(?:^|\s)(?:-d|--data-raw|--data-binary|--data)(?=[\s='"@]|$)\s*=?\s*(\S[\s\S]*)?$/);
  if (!flag) return { kind: 'none' };
  const rest = (flag[1] ?? '').trim();
  const quoted = rest.match(/^'([^']*)'/);
  if (quoted) return { kind: 'ok', body: quoted[1] as string };
  if (rest.startsWith('@')) return { kind: 'bad', reason: 'body from a file (@file) is not allowed' };
  if (rest.startsWith('"')) return { kind: 'bad', reason: 'body must be single-quoted, not double-quoted' };
  return { kind: 'bad', reason: 'body must be a single-quoted JSON string' };
};

export const fenceLanguages = (md: string): string[] => {
  const langs: string[] = [];
  let open: string | null = null;
  for (const line of md.split('\n')) {
    const m = line.match(/^ {0,3}(```+|~~~+)\s*(\S*)/);
    if (!m) continue;
    const marker = (m[1] as string).charAt(0);
    if (open === null) {
      open = marker;
      langs.push(marker === '~' ? '~~~' : (m[2] as string));
    } else if (open === marker && !m[2]) open = null;
  }
  if (open !== null) langs.push('unclosed');
  return langs;
};

const allSh = (): string[] => GUIDES.flatMap((g) => shLines(source(g)));
const platformIt = hasPlatform ? it : it.skip;

describe('guides', () => {
  it('has the four pages with frontmatter titles', () => {
    for (const g of GUIDES) {
      expect(existsSync(join(guidesDir, `${g}.md`)), g).toBe(true);
      expect(source(g)).toMatch(/^---\ntitle: .+/);
    }
  });

  it('uses only sh and text fenced blocks', () => {
    for (const g of GUIDES) {
      const md = source(g);
      for (const l of fenceLanguages(md)) expect(['sh', 'text'], `${g}: fence "${l}"`).toContain(l);
      const prose = md.replace(/^```[\s\S]*?^```$/gm, '');
      expect(prose, `${g}: indented code`).not.toMatch(/^( {4}|\t)\S/m);
    }
  });

  it('uses only simulated-data wording', () => {
    for (const g of GUIDES) {
      expect(source(g), g).not.toMatch(/official|real-time data|live data|operational|TODO|coming soon/i);
    }
  });

  platformIt('names only .PHONY make targets', () => {
    const phony = readFileSync(makefile, 'utf8').match(/^\.PHONY:\s*(.+)$/m)?.[1]?.split(/\s+/) ?? [];
    const used = allSh().flatMap(makeTargets);
    expect(used.length).toBeGreaterThan(0);
    expect(allSh().filter((l) => /^\w+=\S+\s+make\s+up$/.test(l))).not.toHaveLength(0);
    expect(makeTargets('REPLAY_FIXTURE=/fixtures/x.ndjson make up')).toEqual(['up']);
    for (const t of used) expect(phony, t).toContain(t);
  });

  it('uses only port-map ports for localhost URLs', () => {
    let count = 0;
    for (const g of GUIDES) {
      for (const m of source(g).matchAll(/localhost:(\d+)/g)) {
        count += 1;
        expect(PORTS.has(Number(m[1])), `${g}: ${m[0]}`).toBe(true);
      }
    }
    expect(count).toBeGreaterThan(0);
  });

  platformIt('matches every curl to a contract path and method, with valid bodies', () => {
    const { openapi } = loadContracts();
    const ops = listOperations(openapi);
    const ajv = new Ajv({ strict: false, allErrors: true });
    addFormats(ajv);
    ajv.addSchema(openapi, 'openapi');
    const curls = allSh().filter((l) => /(^|\s)curl\s/.test(l) && l.includes('/api/v1/'));
    expect(curls.length).toBeGreaterThan(0);
    const reqSchema = (path: string, method: string): object | undefined => {
      type Item = { requestBody?: { content?: Record<string, { schema?: object }> } };
      const paths = openapi.paths as Record<string, Record<string, Item>>;
      return paths[path]?.[method.toLowerCase()]?.requestBody?.content?.['application/json']?.schema;
    };
    for (const line of curls) {
      const method = line.match(/-X\s+(\w+)/)?.[1] ?? 'GET';
      const url = line.match(/https?:\/\/localhost:\d+(\/api\/v1\/[^\s'"?]*)/)?.[1];
      expect(url, line).toBeDefined();
      const segs = url!.split('/');
      const op = ops.find(
        (o) =>
          o.method === method &&
          o.path.split('/').length === segs.length &&
          o.path.split('/').every((p, i) => (p.startsWith('{') ? /^[\w$.-]+$/.test(segs[i] ?? '') : p === segs[i])),
      );
      expect(op, line).toBeDefined();
      const parsed = parseDataBody(line);
      if (parsed.kind === 'bad') expect.fail(`${line}: ${parsed.reason}`);
      const body = parsed.kind === 'ok' ? parsed.body : undefined;
      if (body !== undefined) expect(() => JSON.parse(body), line).not.toThrow();
      const schema = reqSchema(op!.path, op!.method);
      if (schema) {
        expect(body, `${line} needs a body`).toBeDefined();
        const withRefs = JSON.parse(JSON.stringify(schema).replace(/"#\//g, '"openapi#/'));
        const validate = ajv.compile(withRefs);
        const ok = validate(JSON.parse(body!));
        expect(ok, `${line}: ${ajv.errorsText(validate.errors)}`).toBe(true);
      } else {
        expect(body, `${line} has no request body in the contract`).toBeUndefined();
      }
    }
  });

  platformIt('covers every control endpoint in demo-controls', () => {
    const { openapi } = loadContracts();
    const controls = listOperations(openapi).filter((o) => o.path.startsWith('/api/v1/control/'));
    const lines = shLines(source('demo-controls'));
    for (const o of controls) {
      const hit = lines.some((l) => l.includes(`-X ${o.method}`) && l.includes(o.path.replace(/\{[^}]+\}/, '$INCIDENT_ID')));
      expect(hit, `${o.method} ${o.path}`).toBe(true);
    }
  });

  platformIt('uses request bodies that equal a contract example', () => {
    const { openapi } = loadContracts();
    const examples = listOperations(openapi).flatMap((o) => o.requestExamples.map((e) => JSON.stringify(e.value)));
    for (const line of shLines(source('demo-controls'))) {
      const parsed = parseDataBody(line);
      if (parsed.kind === 'bad') expect.fail(`${line}: ${parsed.reason}`);
      const body = parsed.kind === 'ok' ? parsed.body : undefined;
      if (body) expect(examples, line).toContain(JSON.stringify(JSON.parse(body)));
    }
  });
});

describe('guide test helpers', () => {
  it('parses curl bodies', () => {
    for (const l of [`curl -d '{}'`, `curl -d'{}'`, `curl --data-raw '{}'`, `curl --data='{}'`, `curl --data '{}'`]) {
      expect(parseDataBody(l), l).toEqual({ kind: 'ok', body: '{}' });
    }
    expect(parseDataBody('curl -sS http://localhost:8080/x')).toEqual({ kind: 'none' });
    expect(parseDataBody(`curl -d "{}"`).kind).toBe('bad');
    expect(parseDataBody('curl -d @x.json').kind).toBe('bad');
    expect(parseDataBody('curl --data-binary @x.json').kind).toBe('bad');
  });

  it('extracts make targets past flags and variables', () => {
    expect(makeTargets('make -C ../platform up')).toEqual(['up']);
    expect(makeTargets('REPLAY_FIXTURE=/fixtures/x.ndjson make up')).toEqual(['up']);
    expect(makeTargets('cd ../platform && make demo-reset')).toEqual(['demo-reset']);
  });

  it('finds indented and tilde fences', () => {
    expect(fenceLanguages('```sh\nx\n```\n')).toEqual(['sh']);
    expect(fenceLanguages('  ```bash\nx\n  ```\n')).toEqual(['bash']);
    expect(fenceLanguages('~~~\nx\n~~~\n')).toEqual(['~~~']);
  });
});
