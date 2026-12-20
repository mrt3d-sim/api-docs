import { describe, expect, it } from 'vitest';
import { isLocal, readSite, withServers } from '../src/addresses.ts';
import { loadContracts } from '../src/contracts/load.ts';
import { listChannels } from '../src/contracts/model.ts';

const contracts = loadContracts();
const streamUrl = (env: Record<string, string>) => listChannels(withServers(contracts, env).asyncapi).find((c) => c.id === 'stream')?.url;

describe('addresses from the environment', () => {
  it('default to this machine, where the contracts stay the same objects', () => {
    expect(readSite({ PUBLIC_DOCS_URL: ' ' })).toBe('http://localhost:4322');
    for (const env of [{}, { PUBLIC_API_URL: 'http://localhost:8080', PUBLIC_CMS_URL: 'http://localhost:8082/', PUBLIC_AUTH_URL: '' }]) {
      const out = withServers(contracts, env);
      for (const doc of ['openapi', 'asyncapi', 'cms', 'auth'] as const) expect(out[doc], doc).toBe(contracts[doc]);
    }
  });

  it('replace the servers of their own contract only', () => {
    const out = withServers(contracts, { PUBLIC_API_URL: 'https://api.example.test/' });
    expect(out.openapi.servers).toEqual([{ url: 'https://api.example.test' }]);
    expect(out.cms).toBe(contracts.cms);
    expect(streamUrl({ PUBLIC_API_URL: 'https://api.example.test' })).toBe('wss://api.example.test/api/v1/stream');
    expect(streamUrl({ PUBLIC_API_URL: 'http://localhost:9000' })).toBe('ws://localhost:9000/api/v1/stream');
  });

  it.each(['docs.example.test', 'ftp://docs.example.test', 'https://docs.example.test/api'])('refuse %s, naming the variable', (url) => {
    expect(() => readSite({ PUBLIC_DOCS_URL: url })).toThrow(/PUBLIC_DOCS_URL/);
    expect(() => withServers(contracts, { PUBLIC_CMS_URL: url })).toThrow(/PUBLIC_CMS_URL/);
  });

  it('know this machine by its names', () => {
    for (const url of ['http://localhost:1', 'http://127.0.0.1', 'ws://[::1]:1']) expect(isLocal(url)).toBe(true);
    expect(isLocal('https://localhost.example.test')).toBe(false);
  });
});
