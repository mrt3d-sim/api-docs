import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { contractsDir } from '../contracts/load.ts';

/** The contract file as it is in `CONTRACTS_DIR`, disclaimer included. */
export const GET = (): Response =>
  new Response(readFileSync(join(contractsDir(), 'openapi.yaml')), { headers: { 'Content-Type': 'application/yaml' } });
