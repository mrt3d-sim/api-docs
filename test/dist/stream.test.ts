import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { loadContracts } from '../../src/contracts/load.ts';
import { listMessages } from '../../src/contracts/model.ts';

const html = parse(readFileSync('dist/reference/stream/index.html', 'utf8'));
const { asyncapi, openapi } = loadContracts();
const messages = listMessages(asyncapi, openapi);

describe('dist/reference/stream', () => {
  it('has one msg section per message', () => {
    const ids = html.querySelectorAll('section[id^=msg-]').map((s) => s.id);
    expect(messages.length).toBe(12);
    expect(ids.sort()).toEqual(messages.map((m) => `msg-${m.key}`).sort());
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
