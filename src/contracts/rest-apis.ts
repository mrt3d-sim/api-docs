/** The OpenAPI contracts: `slug` names the pages, `doc` the loaded document, `dir` the folder of its `openapi.yaml`. */
export const REST_APIS = [
  { slug: 'rest', doc: 'openapi', dir: undefined },
  { slug: 'content', doc: 'cms', dir: 'cms' },
  { slug: 'auth', doc: 'auth', dir: 'auth' },
] as const;

export type RestApi = (typeof REST_APIS)[number];

/** One page per contract and locale. */
export const restPaths = () =>
  REST_APIS.flatMap((api) => [undefined, 'en'].map((locale) => ({ params: { locale, api: api.slug }, props: { api } })));
