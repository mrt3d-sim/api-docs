import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { collectionFiles, readCollections } from '../scripts/gen-collections.ts';
import { INTERNAL_CODE } from '../src/contracts/format.ts';
import { loadContracts } from '../src/contracts/load.ts';
import { listOperations } from '../src/contracts/model.ts';
import { copyContracts, mutateYaml } from './helpers.ts';

type Pair = { name: string; value: string };
type BrunoRequest = {
  http?: {
    method: string;
    url: string;
    headers?: Pair[];
    params?: (Pair & { type: string })[];
    body?: { type: string; data: unknown };
    auth: string | { type: string; token: string };
  };
  settings?: { followRedirects: boolean };
};
type PostmanPair = { key: string; value: string };
type PostmanItem = {
  item?: PostmanItem[];
  protocolProfileBehavior?: { followRedirects: boolean };
  request?: {
    method: string;
    header: PostmanPair[];
    url: { raw: string; variable: PostmanPair[] };
    auth?: { type: string; bearer: PostmanPair[] };
    body?: { mode: string; urlencoded?: PostmanPair[] };
  };
};

const contracts = loadContracts();
const committed = readCollections();
const postman = JSON.parse(committed.get('postman/mrt3d-sim.postman_collection.json') ?? '{}') as PostmanItem;

const bruno = [...committed]
  .filter(([path]) => path.startsWith('bruno/'))
  .flatMap(([, text]) => {
    const { http, settings } = parse(text) as BrunoRequest;
    if (!http) return [];
    const { method, url, headers = [], params = [], body, auth } = http;
    return {
      method,
      url,
      pathParams: params.filter((p) => p.type === 'path'),
      headers: Object.fromEntries(headers.map((h) => [h.name, h.value])),
      bearer: typeof auth === 'object' ? auth.token : undefined,
      form: body?.type === 'form-urlencoded' ? Object.fromEntries((body.data as Pair[]).map((f) => [f.name, f.value])) : undefined,
      followRedirects: settings?.followRedirects,
    };
  });
const flatten = (item: PostmanItem): PostmanItem[] => [item, ...(item.item ?? []).flatMap(flatten)];
const postmanRequests = flatten(postman)
  .flatMap(({ request, protocolProfileBehavior }) => {
    if (!request) return [];
    const { method, url, header, auth, body } = request;
    const values = (pairs: PostmanPair[]) => Object.fromEntries(pairs.map((p) => [p.key, p.value]));
    return {
      method,
      url: url.raw,
      pathParams: url.variable.map((v) => ({ name: v.key, value: v.value })),
      headers: values(header.filter((h) => h.key !== 'Content-Type')),
      bearer: auth?.bearer[0]?.value,
      form: body?.urlencoded && values(body.urlencoded),
      followRedirects: protocolProfileBehavior?.followRedirects ?? true,
    };
  });

const expected = [
  ...listOperations(contracts.auth).map((o) => `${o.method} {{authUrl}}${o.path}`),
  ...listOperations(contracts.openapi).map((o) => `${o.method} {{apiUrl}}${o.path}`),
  ...listOperations(contracts.cms).map((o) => `${o.method} {{cmsUrl}}${o.path}`),
].sort();

describe('collections', () => {
  it('are the output of pnpm gen:collections, with no file missing or left over', () => {
    expect(Object.fromEntries(committed), 'run pnpm gen:collections').toEqual(Object.fromEntries(collectionFiles(contracts)));
  });

  it('change when a contract changes', () => {
    const dir = copyContracts();
    mutateYaml(dir, 'cms/openapi.yaml', (doc) => (doc.paths['/healthz'].get.summary = 'Another name'));
    expect(collectionFiles(loadContracts(dir))).not.toEqual(committed);
  });

  it.each([['Bruno', bruno], ['Postman', postmanRequests]] as const)('%s has every operation exactly once', (_, requests) => {
    const found = requests.map((r) => `${r.method} ${r.url.replace(/\?.*/, '').replace(/\/:(\w+)/g, '/{$1}')}`);
    expect(found.sort()).toEqual(expected);
    for (const { url, pathParams } of requests) {
      expect(pathParams.map((p) => p.name), url).toEqual([...url.matchAll(/\/:(\w+)/g)].map((m) => m[1]));
      for (const { name, value } of pathParams) expect(value, `${url} ${name}`).not.toBe('');
    }
  });

  it.each([['Bruno', bruno], ['Postman', postmanRequests]] as const)('%s sends what auth, the feedback and the control requests need', (_, requests) => {
    for (const r of requests) {
      const origin = r.url.startsWith('{{authUrl}}') ? '{{origin}}' : r.url.startsWith('{{cmsUrl}}') ? '{{webOrigin}}' : undefined;
      const control = r.url.includes('/api/v1/control/');
      expect(r.headers, r.url).toEqual(origin && r.method === 'POST' ? { Origin: origin } : {});
      expect(r.bearer, r.url).toBe(control ? '{{bearer}}' : r.url.endsWith('/api/v1/preview') ? '{{previewKey}}' : undefined);
      expect(r.form, r.url).toEqual(r.url.endsWith('/sign-out') ? { return_to: 'http://localhost:5173/' } : undefined);
      expect(r.followRedirects, r.url).toBe(!/\/(sign-in|session\/resume|sign-out)$/.test(r.url));
    }
    expect(requests.filter((r) => r.bearer === '{{bearer}}')).toHaveLength(9);
  });

  it('carry the disclaimer, no internal code, and secrets without a value', () => {
    const disclaimer = 'Concept/demo — not an official MRT Jakarta product. All operational data is simulated.';
    for (const path of ['bruno/opencollection.yml', 'postman/mrt3d-sim.postman_collection.json']) {
      expect(committed.get(path), path).toContain(disclaimer);
    }
    for (const [path, text] of committed) expect(text, path).not.toMatch(INTERNAL_CODE);
    const { variables } = parse(committed.get('bruno/environments/local.yml') ?? '') as { variables: { name: string; value?: string }[] };
    for (const name of ['bearer', 'previewKey']) {
      const variable = variables.find((v) => v.name === name);
      expect(variable).toMatchObject({ secret: true });
      expect(variable).not.toHaveProperty('value');
      expect(postman).toMatchObject({ variable: expect.arrayContaining([expect.objectContaining({ key: name, value: '' })]) });
    }
    expect(variables.find((v) => v.name === 'origin')?.value).toBe('http://localhost:5173');
    expect(variables.find((v) => v.name === 'webOrigin')?.value).toBe('http://localhost:4321');
  });
});
