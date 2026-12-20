import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { APIContext } from 'astro';
import { stringify } from 'yaml';
import { withServers } from '../../addresses.ts';
import { contractsDir, loadContracts } from '../../contracts/load.ts';
import { REST_APIS, type RestApi } from '../../contracts/rest-apis.ts';

export const getStaticPaths = () => REST_APIS.map((api) => ({ params: { dir: api.dir }, props: { api } }));

/** The contract file as it is in `CONTRACTS_DIR`, disclaimer included; written anew only when the build names another server. */
export const GET = ({ props: { api } }: APIContext<{ api: RestApi }>): Response => {
  const contracts = loadContracts();
  const doc = withServers(contracts)[api.doc];
  const body = doc === contracts[api.doc] ? readFileSync(join(contractsDir(), api.dir ?? '', 'openapi.yaml')) : stringify(doc);
  return new Response(body, { headers: { 'Content-Type': 'application/yaml' } });
};
