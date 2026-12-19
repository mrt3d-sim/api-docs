import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { collectionFiles, readCollections } from '../scripts/gen-collections.ts';
import { INTERNAL_CODE } from '../src/contracts/format.ts';
import { loadContracts } from '../src/contracts/load.ts';
import { listOperations } from '../src/contracts/model.ts';
import { copyContracts, mutateYaml } from './helpers.ts';

type BrunoRequest = { http?: { method: string; url: string; params?: { name: string; value: string; type: string }[] } };
type PostmanItem = { item?: PostmanItem[]; request?: { method: string; url: { raw: string; variable: { key: string; value: string }[] } } };

const contracts = loadContracts();
const committed = readCollections();
const postman = JSON.parse(committed.get('postman/mrt3d-sim.postman_collection.json') ?? '{}') as PostmanItem;

const bruno = [...committed]
  .filter(([path]) => path.startsWith('bruno/'))
  .flatMap(([, text]) => (parse(text) as BrunoRequest).http ?? [])
  .map((r) => ({ ...r, pathParams: (r.params ?? []).filter((p) => p.type === 'path') }));
const flatten = (item: PostmanItem): PostmanItem[] => [item, ...(item.item ?? []).flatMap(flatten)];
const postmanRequests = flatten(postman)
  .flatMap((i) => i.request ?? [])
  .map(({ method, url }) => ({ method, url: url.raw, pathParams: url.variable.map((v) => ({ name: v.key, value: v.value })) }));

const expected = [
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

  it('carry the disclaimer, no internal code and no preview key', () => {
    const disclaimer = 'Concept/demo — not an official MRT Jakarta product. All operational data is simulated.';
    for (const path of ['bruno/opencollection.yml', 'postman/mrt3d-sim.postman_collection.json']) {
      expect(committed.get(path), path).toContain(disclaimer);
    }
    for (const [path, text] of committed) expect(text, path).not.toMatch(INTERNAL_CODE);
    const { variables } = parse(committed.get('bruno/environments/local.yml') ?? '') as { variables: object[] };
    expect(variables.at(-1)).toMatchObject({ name: 'previewKey', secret: true });
    expect(variables.at(-1)).not.toHaveProperty('value');
    expect(postman).toMatchObject({ variable: expect.arrayContaining([expect.objectContaining({ key: 'previewKey', value: '' })]) });
  });
});
