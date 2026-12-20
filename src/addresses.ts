import type { Contracts } from './contracts/load.ts';

type Env = Record<string, string | undefined>;

/** An address from the environment, without a path; undefined when the name is unset or empty. */
const readOrigin = (env: Env, name: string): string | undefined => {
  const value = env[name]?.trim();
  if (!value) return undefined;
  const url = URL.parse(value);
  if (!url || !/^https?:$/.test(url.protocol) || url.href !== `${url.origin}/`) {
    throw new Error(`${name} must be an http(s) address without a path, got: ${value}`);
  }
  return url.origin;
};

export const readSite = (env: Env = process.env): string => readOrigin(env, 'PUBLIC_DOCS_URL') ?? 'http://localhost:4322';

export const isLocal = (url: string | URL): boolean => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(url).hostname);

const SERVERS = [
  ['openapi', 'PUBLIC_API_URL'],
  ['cms', 'PUBLIC_CMS_URL'],
  ['auth', 'PUBLIC_AUTH_URL'],
] as const;

/** The contracts with the servers that the environment names. A document whose address stays the same is the same object. */
export const withServers = (contracts: Contracts, env: Env = process.env): Contracts => {
  const out = { ...contracts };
  for (const [doc, name] of SERVERS) {
    const url = readOrigin(env, name);
    if (!url || (contracts[doc].servers as { url: string }[])[0]?.url === url) continue;
    // Without the description of the contract, which says "Local … (docker-compose)".
    out[doc] = { ...contracts[doc], servers: [{ url }] };
    if (doc !== 'openapi') continue;
    const { host, protocol } = new URL(url);
    out.asyncapi = {
      ...contracts.asyncapi,
      servers: { ...(contracts.asyncapi.servers as object), 'api-ws': { host, protocol: protocol === 'https:' ? 'wss' : 'ws' } },
    };
  }
  return out;
};
