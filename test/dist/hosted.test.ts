import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { parse as parseHtml } from 'node-html-parser';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { REST_APIS } from '../../src/contracts/rest-apis.ts';
import { DISCLAIMER } from '../../src/disclaimer.ts';
import { UI } from '../../src/i18n.ts';

const SERVER = { rest: 'https://api.example.test', content: 'https://cms.example.test', auth: 'https://auth.example.test' };

let dist: string;
const read = (...path: string[]) => readFileSync(join(dist, ...path), 'utf8');

beforeAll(() => {
  dist = mkdtempSync(join(tmpdir(), 'api-docs-hosted-'));
  execFileSync('node_modules/.bin/astro', ['build', '--force', '--outDir', dist], {
    stdio: 'pipe',
    env: {
      ...process.env,
      PUBLIC_DOCS_URL: 'https://docs.example.test',
      PUBLIC_WEB_URL: 'https://example.test',
      PUBLIC_API_URL: SERVER.rest,
      PUBLIC_CMS_URL: SERVER.content,
      PUBLIC_AUTH_URL: SERVER.auth,
    },
  });
}, 120_000);

afterAll(() => rmSync(dist, { recursive: true }));

describe('a build for a hosted site', () => {
  it('has its own address in the canonical link and the sitemap', () => {
    expect(read('en/index.html')).toContain('<link rel="canonical" href="https://docs.example.test/en/"');
    expect(read('sitemap-0.xml')).toContain('<loc>https://docs.example.test/</loc>');
    expect(read('sitemap-0.xml')).not.toContain('localhost');
  });

  it.each(['index.html', 'en/index.html', 'reference/auth-grpc/index.html'])('tells link previews %s is a website, once', (page) => {
    expect(read(page).match(/<meta property="og:type"[^>]*>/g)).toEqual(['<meta property="og:type" content="website"/>']);
  });

  it.each(REST_APIS)('sends the requests of $slug to its service, in the downloads too', ({ slug, dir = '' }) => {
    const servers = [{ url: SERVER[slug] }];
    const page = parseHtml(read('reference', slug, 'index.html'), { blockTextElements: { script: true } });
    expect(JSON.parse(page.querySelector('#openapi-spec')!.text).servers).toEqual(servers);
    expect(JSON.parse(read(dir, 'openapi.json')).servers).toEqual(servers);
    expect(read(dir, 'openapi.yaml')).toContain(DISCLAIMER);
    expect(parse(read(dir, 'openapi.yaml'))).toEqual(JSON.parse(read(dir, 'openapi.json')));
  });

  it('shows the address of the stream, and no local one', () => {
    const page = read('en/reference/stream/index.html');
    expect(page).toContain('wss://api.example.test/api/v1/stream');
    expect(page).not.toContain('localhost');
  });

  it('says once on every page with local addresses that they are not its own', () => {
    for (const [prefix, t] of [['', UI.id], ['en', UI.en]] as const) {
      for (const path of ['guides/getting-started', 'guides/mock-modes', 'guides/demo-controls', 'guides/sign-in', 'reference/auth-grpc']) {
        expect(read(prefix, path, 'index.html').split(t.ownMachine).length - 1, `${prefix}/${path}`).toBe(1);
        expect(readFileSync(join('dist', prefix, path, 'index.html'), 'utf8')).not.toContain(t.ownMachine);
      }
      expect(read(prefix, 'guides/architecture/index.html')).not.toContain(t.ownMachine);
    }
  });

  it('keeps its addresses out of the compressed search index, where start.sh cannot change the domain', () => {
    const files = readdirSync(join(dist, 'pagefind'), { recursive: true, encoding: 'utf8' }).filter((f) => /\.pf_(fragment|index|meta)$/.test(f));
    expect(files.length).toBeGreaterThan(10);
    for (const f of files) expect(gunzipSync(readFileSync(join(dist, 'pagefind', f))).includes('example.test'), f).toBe(false);
  });
});
