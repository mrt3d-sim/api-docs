import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { loadContracts } from '../../src/contracts/load.ts';
import { listChannels, listMessages } from '../../src/contracts/model.ts';

const html = parse(readFileSync('dist/reference/stream/index.html', 'utf8'));
const { asyncapi, openapi } = loadContracts();
const messages = listMessages(asyncapi, openapi);
const sectionOf = (id: string) => html.querySelector(`#${id}`)?.closest('section') ?? null;

describe('dist/reference/stream', () => {
  it('has one msg section per message', () => {
    const ids = html.querySelectorAll('h4[id^=msg-]').map((h) => h.id);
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
      const section = sectionOf(`channel-${c.id}`)!;
      expect(section.text).toContain(c.description.replace(/`/g, '').slice(0, 40));
    }
    expect(sectionOf('channel-commandReplies')!.text).toContain('reply queue named by reply_to');
    expect(sectionOf('channel-stream')!.querySelectorAll('p code').map((c) => c.text)).toContain('snapshot');
    expect(sectionOf('channel-stream')!.text).not.toContain('`');
  });

  it('links payload schema and $ref type names to the Scalar model anchor', () => {
    const schemas = Object.keys((openapi.components as { schemas: object }).schemas);
    const links = html.querySelectorAll('a[data-schema-link]');
    for (const m of messages) {
      const payload = sectionOf(`msg-${m.key}`)!.querySelector('a[data-schema-link]');
      expect(payload?.getAttribute('href')).toBe(`/reference/rest/#models/${m.schemaName}`);
    }
    expect(html.querySelectorAll('table[data-schema-table] a[data-schema-link]').length).toBeGreaterThan(0);
    for (const a of links) {
      const name = a.getAttribute('href')!.replace('/reference/rest/#models/', '');
      expect(schemas).toContain(name);
      expect(a.text).toBe(name);
    }
  });

  it('groups the messages by the channels that carry them', () => {
    const groups = html.querySelectorAll('h3[id^=messages-]');
    expect(groups.map((g) => g.text)).toEqual(['Station state stream and Simulation events', 'Simulator commands', 'Command replies']);
    for (const g of groups) {
      const channels = g.id.replace('messages-', '').split('-');
      const keys = g.closest('section')!.querySelectorAll('h4[id^=msg-]').map((h) => h.id.replace('msg-', ''));
      expect(keys).toEqual(messages.filter((m) => m.channels.map((c) => c.id).join() === channels.join()).map((m) => m.key));
    }
  });

  it('says nothing twice in a message', () => {
    for (const m of messages) {
      const text = sectionOf(`msg-${m.key}`)!.childNodes.filter((n) => (n as { tagName?: string }).tagName === 'P').map((p) => p.text).join(' ');
      const sentences = text.split(/(?<=\.)\s+/).filter(Boolean);
      expect(new Set(sentences).size, m.key).toBe(sentences.length);
    }
    const delta = sectionOf('msg-delta')!.text;
    expect(delta.split('Incremental change').length - 1).toBe(1);
    expect(delta.split('drop any delta').length - 1).toBe(1);
    for (const fact of ['Published every tick', 'each item fully replaces', 'leaves the active set', 'resync from a new snapshot'])
      expect(delta).toContain(fact);
  });

  it('prints the local stream URL with a command that connects to it', () => {
    const stream = sectionOf('channel-stream')!;
    expect(stream.text).toContain('Local URL: ws://localhost:8080/api/v1/stream');
    expect(stream.querySelector('.expressive-code')!.text).toContain("new WebSocket('ws://localhost:8080/api/v1/stream')");
  });

  it('mentions seq', () => {
    expect(html.text).toContain('seq');
  });

  for (const id of Object.keys(asyncapi.channels as object)) {
    it(`has channel section ${id}`, () => {
      expect(sectionOf(`channel-${id}`)).not.toBeNull();
    });
  }

  for (const m of messages) {
    describe(m.key, () => {
      const section = sectionOf(`msg-${m.key}`);
      it('has title, addresses and examples', () => {
        expect(section).not.toBeNull();
        expect(section!.text).toContain(m.title);
        for (const c of m.channels) if (c.address) expect(section!.text).toContain(c.address);
        expect(section!.querySelectorAll('[data-example]').length).toBe(m.examples.length);
      });
    });
  }
});
