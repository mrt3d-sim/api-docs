import type { APIContext } from 'astro';
import { loadContracts } from '../../contracts/load.ts';
import { REST_APIS, type RestApi } from '../../contracts/rest-apis.ts';

export const getStaticPaths = () => REST_APIS.map((api) => ({ params: { dir: api.dir }, props: { api } }));

export const GET = ({ props }: APIContext<{ api: RestApi }>): Response => Response.json(loadContracts()[props.api.doc]);
