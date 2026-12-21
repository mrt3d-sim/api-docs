import { describe, expect, it } from 'vitest';
import { loadContracts } from '../src/contracts/load.ts';
import { listChannels, listMessages, listOperations, modelHref, nameForms, nameOperations, obj, refName } from '../src/contracts/model.ts';

const { openapi, asyncapi, cms, auth, authEvents } = loadContracts();
const operations = listOperations(openapi);
const messages = listMessages(asyncapi, openapi);

describe('modelHref', () => {
  it('points at the Scalar model anchor', () => {
    expect(modelHref('Snapshot')).toBe('/reference/rest/#models/Snapshot');
    expect(modelHref('UserEvent', '/en', 'auth')).toBe('/en/reference/auth/#models/UserEvent');
  });
});

describe('listOperations', () => {
  it('lists every contract operation in contract order', () => {
    const ids = Object.values(obj(openapi.paths)).flatMap((item) =>
      Object.values(obj(item)).map((op) => obj(op).operationId).filter(Boolean),
    );
    expect(operations.map((o) => o.operationId)).toEqual(ids);
    expect(ids[0]).toBe('getHealth');
    expect(operations.find((o) => o.operationId === 'returnToRealtime')).toMatchObject({
      method: 'POST',
      path: '/api/v1/control/realtime',
      requestExamples: [],
    });
  });

  it('gives injectIncident at least two request examples', () => {
    const op = operations.find((o) => o.operationId === 'injectIncident');
    expect(op?.requestExamples.length).toBeGreaterThanOrEqual(2);
  });

  it('reads a form body, a header parameter and a redirect', () => {
    const op = listOperations(auth).find((o) => o.operationId === 'signOut')!;
    expect(op).toMatchObject({ form: true, requestExamples: [{ value: { return_to: 'http://localhost:5173/' } }] });
    expect(op.parameters).toMatchObject([{ name: 'Origin', in: 'header', required: true, value: 'http://localhost:5173' }]);
    expect(op.responses.map((r) => r.status)).toContain('303');
    expect(operations.filter((o) => o.form)).toEqual([]);
  });

  it('puts the method and path in place of an operation id', () => {
    const { description } = listOperations(nameOperations(auth)).find((o) => o.operationId === 'getSession')!;
    expect(description).toContain('call `POST /v1/session/refresh`');
  });

  it('gives every JSON response of auth an example; a redirect has none', () => {
    // The sign-in page is HTML and a picture is a JPEG.
    for (const op of listOperations(auth).filter((o) => !['/sign-in', '/avatars/{file}'].includes(o.path))) {
      for (const r of op.responses.filter((r) => !['204', '303'].includes(r.status))) {
        expect(r.examples.length, `${op.operationId} ${r.status}`).toBeGreaterThan(0);
      }
    }
  });

  it('gives every response at least one example', () => {
    for (const op of [...operations, ...listOperations(cms)]) {
      expect(op.responses.length, op.operationId).toBeGreaterThan(0);
      for (const r of op.responses) {
        expect(r.examples.length, `${op.operationId} ${r.status}`).toBeGreaterThanOrEqual(1);
      }
    }
  });
});

describe('listMessages', () => {
  it('lists every contract message in contract order', () => {
    const keys = Object.keys(obj(obj(asyncapi.components).messages));
    expect(messages.map((m) => m.key)).toEqual(keys);
    expect(keys[0]).toBe('snapshot');
    expect(messages.find((m) => m.key === 'returnToRealtime')?.examples[0]?.value).toMatchObject({
      command: 'return_to_realtime',
    });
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

describe('account events', () => {
  it('all have an example, the payload of auth/openapi.yaml and one channel', () => {
    const events = listMessages(authEvents, auth);
    expect(events.map((m) => m.name)).toEqual([
      'user.disabled',
      'user.roles_changed',
      'user.deleted',
      'user.credentials_changed',
      'user.sessions_ended',
    ]);
    for (const m of events) {
      expect(m).toMatchObject({ schemaName: 'UserEvent', channels: [{ id: 'userEvents', address: 'mrt3d.auth', protocol: 'amqp' }] });
      expect(m.examples.length, m.key).toBeGreaterThan(0);
      expect(m.schema, m.key).toHaveProperty('properties');
    }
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

describe('nameForms', () => {
  it('names the forms of a oneOf by title or $ref, at any depth', () => {
    const { schemas, responses } = obj(obj(nameForms(cms)).components) as { schemas: Record<string, object>; responses: Record<string, object> };
    expect(schemas.LinkTarget).toMatchObject({
      description: 'Where a link goes. One of 2 forms: `App`, `Address`. Press the name below to see another.',
    });
    expect(responses.ReleasedBundle).toMatchObject({
      content: { 'application/json': { schema: { description: expect.stringContaining('`Bundle`, `EarlierBundle`') } } },
    });
  });

  it('leaves a nullable field, a discriminator and an example alone', () => {
    const doc = {
      user: { oneOf: [{ $ref: '#/components/schemas/User' }, { type: 'null' }] },
      spec: { oneOf: [{ title: 'A' }, { title: 'B' }], discriminator: { propertyName: 'type' } },
      example: { oneOf: [{ title: 'A' }, { title: 'B' }] },
    };
    expect(nameForms(doc)).toEqual(doc);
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
    expect(chans.map((c) => c.operations.length)).toEqual([1, 1, 1, 0]);
  });
});
