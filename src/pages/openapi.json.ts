import { loadContracts } from '../contracts/load.ts';

export const GET = (): Response => Response.json(loadContracts().openapi);
