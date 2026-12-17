import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { loadContracts } from '../../src/contracts/load.ts';
import { listChannels, listMessages } from '../../src/contracts/model.ts';

const html = parse(readFileSync('dist/reference/stream/index.html', 'utf8'));
const { asyncapi, openapi } = loadContracts();
const messages = listMessages(asyncapi, openapi);

describe('dist/reference/stream', () => {
  it('has one msg section per message', () => {
    const ids = html.querySelectorAll('section[id^=msg-]').map((s) => s.id);
    expect(messages.length).toBeGreaterThan(0);
    expect(ids.sort()).toEqual(messages.map((m) => `msg-${m.key}`).sort());
  });

  it('lists every message, channel and the Messages heading in the on-this-page nav', () => {
    const hrefs = html.querySelectorAll('starlight-toc a').map((a) => a.getAttribute('href'));
    for (const m of messages) expect(hrefs).toContain(`#msg-${m.key}`);
    for (const id of Object.keys(asyncapi.channels as object)) expect(hrefs).toContain(`#channel-${id}`);
    expect(hrefs).toContain('#messages');
  });

  it('renders channel descriptions, the reply queue text and code spans', () => {
    for (const c of listChannels(asyncapi)) {
      const section = html.querySelector(`section#channel-${c.id}`)!;
      expect(section.text).toContain(c.description.replace(/`/g, '').slice(0, 40));
    }
    expect(html.querySelector('section#channel-commandReplies')!.text).toContain('reply queue named by reply_to');
    expect(html.querySelectorAll('section#channel-stream p code').map((c) => c.text)).toContain('snapshot');
    expect(html.querySelector('section#channel-stream')!.text).not.toContain('`');
  });

  it('links payload schema and $ref type names to the Scalar model anchor', () => {
    const schemas = Object.keys((openapi.components as { schemas: object }).schemas);
    const links = html.querySelectorAll('a[data-schema-link]');
    for (const m of messages) {
      const payload = html.querySelector(`section#msg-${m.key} a[data-schema-link]`);
      expect(payload?.getAttribute('href')).toBe(`/reference/rest/#models/${m.schemaName}`);
    }
    expect(html.querySelectorAll('table[data-schema-table] a[data-schema-link]').length).toBeGreaterThan(0);
    for (const a of links) {
      const name = a.getAttribute('href')!.replace('/reference/rest/#models/', '');
      expect(schemas).toContain(name);
      expect(a.text).toBe(name);
    }
  });

  it('mentions seq', () => {
    expect(html.text).toContain('seq');
  });

  for (const id of Object.keys(asyncapi.channels as object)) {
    it(`has channel section ${id}`, () => {
      expect(html.querySelector(`section#channel-${id}`)).not.toBeNull();
    });
  }

  for (const m of messages) {
    describe(m.key, () => {
      const section = html.querySelector(`section#msg-${m.key}`);
      it('has title, addresses and examples', () => {
        expect(section).not.toBeNull();
        expect(section!.text).toContain(m.title);
        for (const c of m.channels) if (c.address) expect(section!.text).toContain(c.address);
        expect(section!.querySelectorAll('[data-example]').length).toBe(m.examples.length);
      });
    });
  }
});
