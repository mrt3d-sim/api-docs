import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PROTO } from '../../contracts/grpc.ts';
import { contractsDir } from '../../contracts/load.ts';

/** The contract file as it is in `CONTRACTS_DIR`, disclaimer included. */
export const GET = (): Response =>
  new Response(readFileSync(join(contractsDir(), PROTO)), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
