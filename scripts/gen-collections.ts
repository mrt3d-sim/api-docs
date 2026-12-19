import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { stripCodes } from '../src/contracts/format.ts';
import { contractsDir, loadContracts, type Contracts } from '../src/contracts/load.ts';
import { listOperations, obj, type RestOperation } from '../src/contracts/model.ts';
import { REST_APIS } from '../src/contracts/rest-apis.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'collections');

const NAME = 'MRT3D Sim';
const APIS = {
  rest: { name: 'Simulation API', variable: 'apiUrl', about: 'Address of `api`' },
  content: { name: 'Content API', variable: 'cmsUrl', about: 'Address of `cms`' },
} as const;

const CONTROL_NOTE =
  '**Send "Reset the simulation" before you use these requests.** They change the running simulation, for everyone who watches it. `make demo-reset` in the private repo `platform` sends the same request. An `api` in replay mode answers 409 `replay_mode` to all of them.';

const DESCRIPTION = `Concept/demo — not an official MRT Jakarta product. All operational data is simulated.

Every request of the simulation API (\`api\`) and the content API (\`cms\`). Generated from the OpenAPI contracts by \`pnpm gen:collections\` in https://github.com/mrt3d-sim/api-docs; changes made here are lost.

"Draft bundle" needs the variable \`previewKey\`: the value of \`CMS_PREVIEW_KEY\` of your own \`cms\`. It is empty here. Never commit or share the real one.`;

type Tag = { name: string; description: string; operations: RestOperation[] };
type Api = { name: string; description: string; variable: string; tags: Tag[] };
type Variable = { name: string; value: string; description: string; secret?: true };
type Model = { apis: Api[]; variables: Variable[] };

const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(obj) : []);
const json = (v: unknown): string => JSON.stringify(v, null, 2);

/** The shared list both collections are written from. */
const buildModel = (contracts: Contracts): Model => {
  const docs = stripCodes(contracts);
  const variables: Variable[] = [];
  const apis = REST_APIS.map(({ slug, doc }): Api => {
    const { name, variable, about } = APIS[slug];
    const openapi = docs[doc];
    const operations = listOperations(openapi);
    variables.push({ name: variable, value: String(list(openapi.servers)[0]?.url), description: about });
    return {
      name,
      variable,
      description: String(obj(openapi.info).description),
      tags: list(openapi.tags).map((tag) => ({
        name: String(tag.name),
        description: [tag.name === 'control' ? CONTROL_NOTE : '', String(tag.description)].filter(Boolean).join('\n\n'),
        operations: operations.filter((o) => o.tag === tag.name),
      })),
    };
  });
  variables.push({
    name: 'previewKey',
    value: '',
    description: 'Preview key of your own `cms` (`CMS_PREVIEW_KEY`); never commit the real value',
    secret: true,
  });
  return { apis, variables };
};

/** The first request example is the body; the others go into the description. */
const describe = (o: RestOperation): string =>
  [o.description, ...o.requestExamples.slice(1).map((e) => `Other body, ${e.summary ?? e.name}:\n\n\`\`\`json\n${json(e.value)}\n\`\`\``)]
    .filter(Boolean)
    .join('\n\n');

const urlOf = (api: Api, o: RestOperation): string => {
  const query = o.parameters.filter((p) => p.in === 'query' && p.required).map((p) => `${p.name}=${encodeURIComponent(p.value)}`);
  return `{{${api.variable}}}${o.path.replace(/\{(\w+)\}/g, ':$1')}${query.length ? `?${query.join('&')}` : ''}`;
};

/** YAML as Bruno writes it, so that saving a request in the app gives a small diff. */
const yml = (doc: object): string =>
  stringify(doc, { lineWidth: 0, minContentWidth: 0 }).replace(/\n(?=(?:info|http|settings|docs|request):)/g, '\n\n');

const fileName = (name: string): string => name.replace(/[\\/:*?"<>|]/g, '-');
const markdown = (content: string) => ({ content, type: 'text/markdown' });

const brunoFiles = ({ apis, variables }: Model): [string, string][] => {
  const folder = (name: string, seq: number, docs: string) =>
    yml({ info: { name, type: 'folder', seq }, request: { auth: 'inherit' }, docs: markdown(docs) });
  const request = (api: Api, o: RestOperation, seq: number) => {
    const [body] = o.requestExamples;
    const docs = describe(o);
    return yml({
      info: { name: o.summary, type: 'http', seq, tags: [o.tag] },
      http: {
        method: o.method,
        url: urlOf(api, o),
        ...(o.parameters.length && {
          params: o.parameters.map((p) => ({
            name: p.name,
            value: p.value,
            type: p.in,
            ...(p.description && { description: p.description }),
            ...(!p.required && { disabled: true }),
          })),
        }),
        ...(body && { body: { type: 'json', data: json(body.value) } }),
        auth: o.bearer ? { type: 'bearer', token: '{{previewKey}}' } : 'inherit',
      },
      settings: { encodeUrl: true, timeout: 0, followRedirects: true, maxRedirects: 5, forwardAuthorizationHeader: false },
      ...(docs && { docs }),
    });
  };
  return [
    [
      'opencollection.yml',
      yml({
        opencollection: '1.0.0',
        info: { name: NAME, version: '1' },
        docs: markdown(DESCRIPTION),
        bundled: false,
        extensions: { bruno: { ignore: ['node_modules', '.git'] } },
      }),
    ],
    [
      'environments/local.yml',
      yml({
        name: 'local',
        variables: variables.map(({ name, value, description, secret }) =>
          secret ? { secret, name, description } : { name, value, description },
        ),
      }),
    ],
    ...apis.flatMap((api, a): [string, string][] => [
      [`${api.name}/folder.yml`, folder(api.name, a + 1, api.description)],
      ...api.tags.flatMap((tag, t): [string, string][] => [
        [`${api.name}/${tag.name}/folder.yml`, folder(tag.name, t + 1, tag.description)],
        ...tag.operations.map((o, i): [string, string] => [
          `${api.name}/${tag.name}/${fileName(o.summary)}.yml`,
          request(api, o, i + 1),
        ]),
      ]),
    ]),
  ];
};

const postmanCollection = ({ apis, variables }: Model): object => ({
  info: {
    name: NAME,
    description: DESCRIPTION,
    schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
  },
  item: apis.map((api) => ({
    name: api.name,
    description: api.description,
    item: api.tags.map((tag) => ({
      name: tag.name,
      description: tag.description,
      item: tag.operations.map((o) => {
        const [body] = o.requestExamples;
        const params = (where: 'path' | 'query') =>
          o.parameters
            .filter((p) => p.in === where)
            .map((p) => ({
              key: p.name,
              value: p.value,
              ...(p.description && { description: p.description }),
              ...(!p.required && { disabled: true }),
            }));
        const raw = urlOf(api, o);
        return {
          name: o.summary,
          request: {
            method: o.method,
            header: body ? [{ key: 'Content-Type', value: 'application/json' }] : [],
            url: {
              raw,
              host: [`{{${api.variable}}}`],
              path: raw.replace(/\?.*/, '').split('/').slice(1),
              query: params('query'),
              variable: params('path'),
            },
            ...(o.bearer && { auth: { type: 'bearer', bearer: [{ key: 'token', value: '{{previewKey}}', type: 'string' }] } }),
            ...(body && { body: { mode: 'raw', raw: json(body.value), options: { raw: { language: 'json' } } } }),
            description: describe(o),
          },
          response: [],
        };
      }),
    })),
  })),
  // The v2.1 format has no way to mark a collection variable as secret.
  variable: variables.map(({ name, value, description }) => ({ key: name, value, type: 'string', description })),
});

/** Every generated file: path in `collections/` and content. */
export const collectionFiles = (contracts: Contracts): Map<string, string> => {
  const model = buildModel(contracts);
  return new Map([
    ...brunoFiles(model).map(([path, text]): [string, string] => [`bruno/${path}`, text]),
    ['postman/mrt3d-sim.postman_collection.json', `${json(postmanCollection(model))}\n`],
  ]);
};

/** The collection files on disk; a dotfile such as a reader's own `.env` is not one. */
export const readCollections = (dir: string = outDir): Map<string, string> =>
  new Map(
    readdirSync(dir, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => join(e.parentPath, e.name))
      .map((path) => [relative(dir, path), readFileSync(path, 'utf8')]),
  );

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = collectionFiles(loadContracts(contractsDir(root)));
  mkdirSync(outDir, { recursive: true });
  for (const path of readCollections().keys()) if (!files.has(path)) rmSync(join(outDir, path));
  for (const [path, text] of files) {
    mkdirSync(dirname(join(outDir, path)), { recursive: true });
    writeFileSync(join(outDir, path), text);
  }
  console.log(`gen-collections: wrote ${files.size} files to ${outDir}`);
}
