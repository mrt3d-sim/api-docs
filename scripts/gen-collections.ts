import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { stringify } from 'yaml';
import { stripCodes } from '../src/contracts/format.ts';
import { contractsDir, loadContracts, type Contracts } from '../src/contracts/load.ts';
import { listOperations, nameOperations, obj, type RestOperation, type RestParameter } from '../src/contracts/model.ts';
import { REST_APIS } from '../src/contracts/rest-apis.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'collections');

const NAME = 'MRT3D Sim';
const APIS = {
  rest: { name: 'Simulation API', variable: 'apiUrl', about: 'Address of `api`', bearer: 'bearer', origin: '' },
  content: { name: 'Content API', variable: 'cmsUrl', about: 'Address of `cms`', bearer: 'previewKey', origin: 'webOrigin' },
  auth: { name: 'Auth API', variable: 'authUrl', about: 'Address of `auth`', bearer: '', origin: 'origin' },
} as const;

const CONTROL_NOTE =
  '**Send "Reset the simulation" before you use these requests.** They change the running simulation, for everyone who watches it. They need the variable `bearer`. `make demo-reset` in the private repo `platform` sends the same request. An `api` in replay mode answers 409 `replay_mode` to all of them.';

const DESCRIPTION = `Concept/demo — not an official MRT Jakarta product. All operational data is simulated.

Every request of the simulation API (\`api\`), the content API (\`cms\`) and the auth API (\`auth\`). Generated from the OpenAPI contracts by \`pnpm gen:collections\` in https://github.com/mrt3d-sim/api-docs; changes made here are lost.

Two variables are empty here. Never commit or share a real value.

- \`bearer\`, for the control requests: an access token of an account with the permission \`sim.control\`. It counts for 10 minutes. In the folder of \`platform\`, \`docker compose exec -T auth /auth token mint --login <username>\` prints one.
- \`previewKey\`, for "Draft bundle": the value of \`CMS_PREVIEW_KEY\` of your own \`cms\`.

The \`POST\` requests of the auth API send the variable \`origin\` as the \`Origin\` header; it must be an origin that \`auth\` allows. "Send feedback" of the content API sends \`webOrigin\`, the address of the landing page. Requests that answer with a redirect do not follow it, so you see the cookies and the target.`;

type Tag = { name: string; description: string; operations: RestOperation[] };
type Api = { name: string; description: string; variable: string; bearer: string; origin: string; tags: Tag[] };
type Variable = { name: string; value: string; description: string; secret?: true };
type Model = { apis: Api[]; variables: Variable[] };

const list = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.map(obj) : []);
const json = (v: unknown): string => JSON.stringify(v, null, 2);

const headersOf = (o: RestOperation) => o.parameters.filter((p) => p.in === 'header');
/** `Origin` comes from a variable, because the allowed apps differ per installation. */
const headerValue = (api: Api, p: RestParameter): string => (p.name === 'Origin' ? `{{${api.origin}}}` : p.value);
/** A request that can answer with a redirect shows it, with its cookies, instead of the page behind it. */
const redirects = (o: RestOperation): boolean => o.responses.some((r) => r.status === '303');
const formFields = (o: RestOperation): [string, string][] =>
  Object.entries(obj(o.requestExamples[0]?.value)).map(([name, value]) => [name, String(value)]);

/** The shared list both collections are written from. */
const buildModel = (contracts: Contracts): Model => {
  const docs = stripCodes(contracts);
  const variables: Variable[] = [];
  const apis = REST_APIS.map(({ slug, doc }): Api => {
    const { name, variable, about, bearer, origin } = APIS[slug];
    const openapi = nameOperations(docs[doc]);
    const operations = listOperations(openapi);
    variables.push({ name: variable, value: String(list(openapi.servers)[0]?.url), description: about });
    return {
      name,
      variable,
      bearer,
      origin,
      description: String(obj(openapi.info).description),
      tags: list(openapi.tags).map((tag) => ({
        name: String(tag.name),
        description: [tag.name === 'control' ? CONTROL_NOTE : '', String(tag.description)].filter(Boolean).join('\n\n'),
        operations: operations.filter((o) => o.tag === tag.name),
      })),
    };
  });
  const originIn = (name: string): string =>
    apis
      .filter((a) => a.origin === name)
      .flatMap((a) => a.tags.flatMap((t) => t.operations.flatMap(headersOf)))
      .find((p) => p.name === 'Origin')?.value ?? '';
  variables.push(
    { name: 'origin', value: originIn('origin'), description: 'The app that the `POST` requests of `auth` come from' },
    { name: 'webOrigin', value: originIn('webOrigin'), description: 'The landing page, which "Send feedback" of `cms` comes from' },
    {
      name: 'bearer',
      value: '',
      description: 'Access token of an account with `sim.control`, for the control requests; never commit a real one',
      secret: true,
    },
    {
      name: 'previewKey',
      value: '',
      description: 'Preview key of your own `cms` (`CMS_PREVIEW_KEY`); never commit the real value',
      secret: true,
    },
  );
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
    const headers = headersOf(o);
    const params = o.parameters.filter((p) => p.in !== 'header');
    return yml({
      info: { name: o.summary, type: 'http', seq, tags: [o.tag] },
      http: {
        method: o.method,
        url: urlOf(api, o),
        ...(headers.length && {
          headers: headers.map((p) => ({ name: p.name, value: headerValue(api, p), description: p.description })),
        }),
        ...(params.length && {
          params: params.map((p) => ({
            name: p.name,
            value: p.value,
            type: p.in,
            ...(p.description && { description: p.description }),
            ...(!p.required && { disabled: true }),
          })),
        }),
        ...(body && {
          body: o.form
            ? { type: 'form-urlencoded', data: formFields(o).map(([name, value]) => ({ name, value })) }
            : { type: 'json', data: json(body.value) },
        }),
        auth: o.bearer ? { type: 'bearer', token: `{{${api.bearer}}}` } : 'inherit',
      },
      settings: { encodeUrl: true, timeout: 0, followRedirects: !redirects(o), maxRedirects: 5, forwardAuthorizationHeader: false },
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
          ...(redirects(o) && { protocolProfileBehavior: { followRedirects: false } }),
          request: {
            method: o.method,
            header: [
              // Postman sets the type of a form by itself.
              ...(body && !o.form ? [{ key: 'Content-Type', value: 'application/json' }] : []),
              ...headersOf(o).map((p) => ({ key: p.name, value: headerValue(api, p), description: p.description })),
            ],
            url: {
              raw,
              host: [`{{${api.variable}}}`],
              path: raw.replace(/\?.*/, '').split('/').slice(1),
              query: params('query'),
              variable: params('path'),
            },
            ...(o.bearer && { auth: { type: 'bearer', bearer: [{ key: 'token', value: `{{${api.bearer}}}`, type: 'string' }] } }),
            ...(body && {
              body: o.form
                ? { mode: 'urlencoded', urlencoded: formFields(o).map(([key, value]) => ({ key, value, type: 'text' })) }
                : { mode: 'raw', raw: json(body.value), options: { raw: { language: 'json' } } },
            }),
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
