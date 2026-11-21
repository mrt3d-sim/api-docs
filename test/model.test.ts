import { describe, expect, it } from 'vitest';
import { loadContracts } from '../src/contracts/load.ts';
import { listMessages, listOperations } from '../src/contracts/model.ts';

const { openapi, asyncapi } = loadContracts();
const operations = listOperations(openapi);
const messages = listMessages(asyncapi, openapi);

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
});
