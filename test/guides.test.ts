import { existsSync, mkdirSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { Ajv } from 'ajv';
import addFormats from 'ajv-formats';
import { describe, expect, it } from 'vitest';
import { loadGrpc } from '../src/contracts/grpc.ts';
import { loadContracts } from '../src/contracts/load.ts';
import { listMessages, listOperations, obj } from '../src/contracts/model.ts';

const GUIDES = ['getting-started', 'architecture', 'mock-modes', 'demo-controls', 'sign-in'];
const PORTS = new Set([8080, 8081, 8082, 8083, 9083, 8025, 4321, 4322, 5173, 5174, 5672, 15672, 5432]);
// English is the source (decision 147); the Indonesian pages at the root must keep every command unchanged.
const guidesDir = join(process.cwd(), 'src/content/docs/en/guides');
const idGuidesDir = join(process.cwd(), 'src/content/docs/guides');
const platform = resolve('../platform');
const makefile = join(platform, 'Makefile');
const hasPlatform = existsSync(makefile);
if (!hasPlatform) console.warn('guides.test: ../platform not found, skipping platform-dependent checks');

const source = (name: string): string => readFileSync(join(guidesDir, `${name}.md`), 'utf8');

export type Block = { lang: string; lines: string[] };

const scanFences = (md: string): { blocks: Block[]; prose: string[] } => {
  const blocks: Block[] = [];
  const prose: string[] = [];
  let open: { char: string; len: number; block: Block } | null = null;
  for (const line of md.split('\n')) {
    const m = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (open === null) {
      if (m) {
        const fence = m[1] ?? '';
        open = { char: fence.charAt(0), len: fence.length, block: { lang: (m[2] ?? '').trim().split(/\s+/)[0] ?? '', lines: [] } };
      } else prose.push(line);
    } else if (m && (m[1] ?? '').startsWith(open.char) && (m[1] ?? '').length >= open.len && !(m[2] ?? '').trim()) {
      blocks.push(open.block);
      open = null;
    } else open.block.lines.push(line);
  }
  if (open !== null) throw new Error('unclosed code fence');
  return { blocks, prose };
};

export const fencedBlocks = (md: string): Block[] => scanFences(md).blocks;

const shLines = (md: string): string[] =>
  fencedBlocks(md)
    .filter((b) => b.lang === 'sh')
    .flatMap((b) => b.lines.join('\n').replace(/\\\n\s*/g, ' ').split('\n'))
    .map((l) => l.trim())
    .filter(Boolean);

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
  if (quoted) return { kind: 'ok', body: quoted[1] ?? '' };
  if (rest.startsWith('@')) return { kind: 'bad', reason: 'body from a file (@file) is not allowed' };
  if (rest.startsWith('"')) return { kind: 'bad', reason: 'body must be single-quoted, not double-quoted' };
  return { kind: 'bad', reason: 'body must be a single-quoted JSON string' };
};

const allSh = (): string[] => GUIDES.flatMap((g) => shLines(source(g)));
const platformIt = hasPlatform ? it : it.skip;

describe('guides', () => {
  it('has the five pages with frontmatter titles', () => {
    for (const g of GUIDES) {
      expect(existsSync(join(guidesDir, `${g}.md`)), g).toBe(true);
      expect(source(g)).toMatch(/^---\ntitle: .+/);
    }
  });

  it('uses only sh and text fenced blocks', () => {
    for (const g of GUIDES) {
      const md = source(g);
      for (const b of fencedBlocks(md)) expect(['sh', 'text'], `${g}: fence "${b.lang}"`).toContain(b.lang);
      const prose = scanFences(md).prose.join('\n');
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

  it('clones all repositories, then changes only into folders that exist', () => {
    let cwd = mkdtempSync(join(tmpdir(), 'api-docs-guide-'));
    const start = cwd;
    const cloned: string[] = [];
    for (const line of shLines(source('getting-started'))) {
      const [cmd, arg = '', target = ''] = line.split(/\s+/);
      if (cmd === 'mkdir') mkdirSync(resolve(cwd, arg));
      if (cmd === 'git' && arg === 'clone') {
        expect(target).toMatch(/^https:\/\/github\.com\/mrt3d-sim\/[a-z-]+\.git$/);
        cloned.push(basename(target, '.git'));
        mkdirSync(resolve(cwd, basename(target, '.git')));
      }
      if (cmd === 'cd') cwd = resolve(cwd, arg);
      expect(cwd.startsWith(start) && existsSync(cwd), line).toBe(true);
      if (cmd === 'make') expect(basename(cwd), line).toBe('platform');
    }
    expect(cloned.sort()).toEqual(['api', 'api-docs', 'assets', 'auth', 'cms', 'dashboard', 'platform', 'simulator', 'viewer', 'web']);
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

  it('matches every curl to a contract path and method, with valid bodies', () => {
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

  it('matches every gRPC call to the proto', () => {
    const { package: pkg, services } = loadGrpc();
    const known = services.flatMap((s) => s.calls.map((c) => `${pkg}.${s.name}/${c.name}`));
    const used = allSh().flatMap((l) => /buf curl .*localhost:9083\/(\S+)/.exec(l)?.[1] ?? []);
    expect(used.length).toBeGreaterThan(0);
    for (const call of used) expect(known).toContain(call);
  });

  it('names every account event and every field of the bundle, in both languages', () => {
    const { auth, authEvents, cms } = loadContracts();
    const bundle = obj(obj(obj(obj(cms.components).schemas).Bundle).properties);
    const firstCells = (dir: string, name: string) =>
      [...readFileSync(join(dir, `${name}.md`), 'utf8').matchAll(/^\| `([^`]+)` \|/gm)].map((m) => m[1]);
    for (const dir of [guidesDir, idGuidesDir]) {
      expect(firstCells(dir, 'sign-in').filter((c) => c?.startsWith('user.'))).toEqual(listMessages(authEvents, auth).map((m) => m.name));
      expect(firstCells(dir, 'architecture')).toEqual(Object.keys(bundle));
    }
  });

  it('explains every error status of the controls, in both languages', () => {
    const { openapi } = loadContracts();
    const controls = listOperations(openapi).filter((o) => o.path.startsWith('/api/v1/control/'));
    const errors = new Set(controls.flatMap((o) => o.responses.map((r) => r.status)).filter((s) => s >= '400'));
    for (const dir of [guidesDir, idGuidesDir]) {
      const rows = [...readFileSync(join(dir, 'demo-controls.md'), 'utf8').matchAll(/^\| (\d{3}) \|/gm)].map((m) => m[1]);
      expect([...new Set(rows)]).toEqual([...errors].sort());
    }
  });

  it('gives the viewer mock-mode command, URL and fixture', () => {
    const md = source('mock-modes');
    const start = md.indexOf('## viewer mock mode');
    expect(start).toBeGreaterThan(-1);
    const next = md.indexOf('\n## ', start + 1);
    const section = md.slice(start, next === -1 ? undefined : next);
    const lines = shLines(section);
    for (const cmd of ['cd ../viewer', 'pnpm install', 'pnpm dev:mock']) expect(lines, cmd).toContain(cmd);
    for (const text of [
      'http://localhost:5174',
      'http://localhost:5174/?mockRate=10',
      'public/mock/bhi-weekday-am-peak.ndjson',
      'pnpm sync:upstream',
    ]) {
      expect(section, text).toContain(text);
    }
    expect(section).not.toMatch(/see the viewer README/i);
  });

  it('covers every control endpoint in demo-controls', () => {
    const { openapi } = loadContracts();
    const controls = listOperations(openapi).filter((o) => o.path.startsWith('/api/v1/control/'));
    const lines = shLines(source('demo-controls'));
    for (const o of controls) {
      const hit = lines.some((l) => l.includes(`-X ${o.method}`) && l.includes(o.path.replace(/\{[^}]+\}/, '$INCIDENT_ID')));
      expect(hit, `${o.method} ${o.path}`).toBe(true);
    }
    const open = lines.filter((l) => l.includes('/api/v1/control/') && !l.includes('-H "Authorization: Bearer $BEARER"'));
    expect(open).toEqual([]);
  });

  platformIt('lists the facility ids, types and levels of the platform registry and the fixture', () => {
    const rows = (md: string): string[][] =>
      [...md.matchAll(/^\| (`[A-Z]+-.+) \|$/gm)].map((m) => {
        const [ids = '', type = '', level = ''] = m[1]!.replaceAll('`', '').split(' | ');
        return [ids, type, level];
      });
    const guide = rows(source('demo-controls'));
    expect(guide).toEqual(rows(readFileSync(join(platform, 'contracts', 'README.md'), 'utf8')));

    const [first = ''] = readFileSync(join(platform, 'contracts', 'fixtures/bhi-weekday-am-peak.ndjson'), 'utf8').split('\n', 1);
    const { facilities } = JSON.parse(first) as { facilities: { id: string }[] };
    expect(guide.flatMap(([ids = '']) => ids.split(', ')).sort()).toEqual(facilities.map((f) => f.id).sort());
  });

  it('uses request bodies that equal a contract example', () => {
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

describe('Indonesian guides', () => {
  const idSource = (name: string): string => readFileSync(join(idGuidesDir, `${name}.md`), 'utf8');

  it('exist for every English guide, with the same code blocks', () => {
    for (const g of GUIDES) expect(fencedBlocks(idSource(g)), g).toEqual(fencedBlocks(source(g)));
  });

  it('keep every localhost URL and link only to Indonesian pages', () => {
    for (const g of GUIDES) {
      const urls = (md: string) => [...md.matchAll(/https?:\/\/[^\s)`]+/g)].map((m) => m[0]).sort();
      expect(urls(idSource(g)), g).toEqual(urls(source(g)));
      expect(idSource(g), g).not.toContain('](/en/');
      expect(source(g), g).not.toMatch(/\]\(\/(guides|reference)\//);
    }
  });

  it('use only simulated-data wording', () => {
    for (const g of GUIDES) expect(idSource(g), g).not.toMatch(/resmi|operasional|data langsung|real-time|TODO/i);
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

  it('parses fenced blocks', () => {
    expect(fencedBlocks('  ```sh\n  make up\n  ```\n')).toEqual([{ lang: 'sh', lines: ['  make up'] }]);
    expect(fencedBlocks('~~~sh\nx\n~~~\n')).toEqual([{ lang: 'sh', lines: ['x'] }]);
    expect(fencedBlocks('````text\n```\nx\n```\n````\n')).toEqual([{ lang: 'text', lines: ['```', 'x', '```'] }]);
    expect(() => fencedBlocks('```sh\nx\n')).toThrow('unclosed');
    expect(fencedBlocks('```\nx\n```\n')[0]?.lang).toBe('');
  });

  it('checks commands in indented sh blocks', () => {
    expect(shLines('  ```sh\n  make up\n  ```\n')).toEqual(['make up']);
  });
});
