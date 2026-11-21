import { describe, expect, it } from 'vitest';
import { loadContracts } from '../src/contracts/load.ts';
import { listChannels, listMessages, listOperations, modelHref, refName } from '../src/contracts/model.ts';

const { openapi, asyncapi } = loadContracts();
const operations = listOperations(openapi);
const messages = listMessages(asyncapi, openapi);

describe('modelHref', () => {
  it('points at the Scalar model anchor', () => {
    expect(modelHref('Snapshot')).toBe('/reference/rest/#models/Snapshot');
  });
});

describe('listOperations', () => {
  it('lists 15 operations in contract order', () => {
    expect(operations).toHaveLength(15);
    expect(operations[0]?.operationId).toBe('getHealth');
  });

  it('gives injectIncident at least two request examples', () => {
    const op = operations.find((o) => o.operationId === 'injectIncident');
    expect(op?.requestExamples.length).toBeGreaterThanOrEqual(2);
  });

  it('gives every response at least one example', () => {
    for (const op of operations) {
      expect(op.responses.length, op.operationId).toBeGreaterThan(0);
      for (const r of op.responses) {
        expect(r.examples.length, `${op.operationId} ${r.status}`).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe('listMessages', () => {
  it('lists the 12 messages', () => {
    expect(messages.map((m) => m.key)).toEqual([
      'snapshot', 'delta', 'setSpeed', 'pause', 'resume', 'jump',
      'setDayType', 'injectIncident', 'clearIncident', 'reset', 'commandAck', 'commandReject',
    ]);
  });

  it('lists every channel a message is used on, with protocol', () => {
    const snap = messages.find((m) => m.key === 'snapshot');
    const stream = snap?.channels.find((c) => c.id === 'stream');
    expect(stream).toEqual({ id: 'stream', address: '/api/v1/stream', protocol: 'ws' });
    expect(snap?.channels.map((c) => c.id)).toContain('events');
    expect(snap?.operations.length).toBeGreaterThan(0);
  });

  it('gives every message an example and a schema', () => {
    for (const m of messages) {
      expect(m.examples.length, m.key).toBeGreaterThanOrEqual(1);
      expect(m.schemaName, m.key).toBeTruthy();
      expect(m.schema, m.key).toBeTypeOf('object');
    }
  });

  it('resolves delta to the Delta schema', () => {
    expect(messages.find((m) => m.key === 'delta')?.schemaName).toBe('Delta');
  });

  it('gives operations an effective direction and role', () => {
    const find = (k: string) => messages.find((m) => m.key === k)?.operations;
    expect(find('setSpeed')).toEqual([{ id: 'handleCommand', action: 'receive', role: 'message' }]);
    expect(find('commandAck')).toEqual([{ id: 'handleCommand', action: 'send', role: 'reply' }]);
    expect(find('snapshot')).toEqual(
      expect.arrayContaining([
        { id: 'sendStream', action: 'send', role: 'message' },
        { id: 'publishEvents', action: 'send', role: 'message' },
      ]),
    );
  });
});

describe('example values', () => {
  it('are defined everywhere, with refs followed', () => {
    for (const op of operations) {
      for (const e of op.requestExamples) expect(e.value, op.operationId).not.toBeUndefined();
      for (const r of op.responses) for (const e of r.examples) expect(e.value, `${op.operationId} ${r.status}`).not.toBeUndefined();
    }
    for (const m of messages) for (const e of m.examples) expect(e.value, m.key).not.toBeUndefined();
    const ok = operations.find((o) => o.operationId === 'getState')?.responses.find((r) => r.status === '200');
    expect(ok?.examples[0]?.value).toHaveProperty('seq');
  });
});

describe('refName', () => {
  it('returns the last segment', () => {
    expect(refName('./openapi.yaml#/components/schemas/Delta')).toBe('Delta');
  });
});

describe('message description and channels', () => {
  it('exposes the message description', () => {
    expect(messages.find((m) => m.key === 'snapshot')?.description).toContain('first stream message');
  });

  it('lists channels in contract order with protocol and description', () => {
    const chans = listChannels(asyncapi);
    expect(chans.map((c) => c.id)).toEqual(['stream', 'events', 'commands', 'commandReplies']);
    expect(chans[0]).toMatchObject({ address: '/api/v1/stream', protocol: 'ws' });
    expect(chans[3]?.address).toBeNull();
    expect(chans[1]?.description).toContain('Topic exchange');
    expect(chans[0]?.messages).toEqual(['snapshot', 'delta']);
  });
});
