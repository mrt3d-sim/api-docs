import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIContext } from 'astro';
import { contractsDir } from '../../contracts/load.ts';
import { REST_APIS, type RestApi } from '../../contracts/rest-apis.ts';

export const getStaticPaths = () => REST_APIS.map((api) => ({ params: { dir: api.dir }, props: { api } }));

/** The contract file as it is in `CONTRACTS_DIR`, disclaimer included. */
export const GET = ({ props }: APIContext<{ api: RestApi }>): Response =>
  new Response(readFileSync(join(contractsDir(), props.api.dir ?? '', 'openapi.yaml')), { headers: { 'Content-Type': 'application/yaml' } });
