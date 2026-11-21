import type { AsyncApiDoc, OpenApiDoc } from './load.ts';

export type Example = { name: string; summary?: string; value: unknown };

export type RestOperation = {
  method: string;
  path: string;
  operationId: string;
  summary: string;
  tag: string;
  requestExamples: Example[];
  responses: { status: string; description: string; examples: Example[] }[];
};

export type AsyncMessage = {
  key: string;
  name: string;
  title: string;
  summary: string;
  schemaName: string;
  schema: object;
  channels: { id: string; address: string | null; protocol: string }[];
  operations: { id: string; action: 'send' | 'receive' }[];
  examples: Example[];
};

type Obj = Record<string, unknown>;

const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const lastSegment = (ref: string): string => ref.split('/').pop() ?? '';

const resolveLocal = (doc: Obj, ref: string): Obj => {
  let cur: unknown = doc;
  for (const part of ref.replace(/^#\//, '').split('/')) cur = obj(cur)[part];
  return obj(cur);
};

const deref = (doc: Obj, node: unknown): Obj => {
  const n = obj(node);
  return typeof n.$ref === 'string' && n.$ref.startsWith('#/') ? resolveLocal(doc, n.$ref) : n;
};

const mediaExamples = (media: Obj): Example[] => {
  if ('example' in media) return [{ name: 'default', value: media.example }];
  return Object.entries(obj(media.examples)).map(([name, e]) => {
    const ex = obj(e);
    const summary = str(ex.summary);
    return { name, ...(summary ? { summary } : {}), value: ex.value };
  });
};

const jsonExamples = (doc: Obj, container: Obj): Example[] =>
  mediaExamples(obj(obj(deref(doc, container).content)['application/json']));

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

export const listOperations = (openapi: OpenApiDoc): RestOperation[] => {
  const out: RestOperation[] = [];
  for (const [path, item] of Object.entries(obj(openapi.paths))) {
    for (const method of METHODS) {
      const op = obj(obj(item)[method]);
      if (!Object.keys(op).length) continue;
      const tags = Array.isArray(op.tags) ? op.tags : [];
      out.push({
        method: method.toUpperCase(),
        path,
        operationId: str(op.operationId),
        summary: str(op.summary),
        tag: str(tags[0]),
        requestExamples: jsonExamples(openapi, obj(op.requestBody)),
        responses: Object.entries(obj(op.responses)).map(([status, r]) => {
          const resp = deref(openapi, r);
          return { status, description: str(resp.description), examples: jsonExamples(openapi, resp) };
        }),
      });
    }
  }
  return out;
};

/**
 * Protocol rule: the protocol of the first server a channel references (`servers[].$ref`);
 * otherwise the first key of the channel's `bindings`; otherwise an empty string.
 */
const channelProtocol = (asyncapi: Obj, channel: Obj): string => {
  const servers = Array.isArray(channel.servers) ? channel.servers : [];
  for (const s of servers) {
    const protocol = str(deref(asyncapi, s).protocol);
    if (protocol) return protocol;
  }
  return Object.keys(obj(channel.bindings))[0] ?? '';
};

const messageKey = (ref: unknown): string => {
  const r = str(obj(ref).$ref);
  return r.startsWith('#/components/messages/') ? lastSegment(r) : '';
};

const resolveMessageRef = (asyncapi: Obj, ref: unknown): string => {
  const direct = messageKey(ref);
  if (direct) return direct;
  const r = str(obj(ref).$ref);
  return r ? messageKey(resolveLocal(asyncapi, r)) : '';
};

export const listMessages = (asyncapi: AsyncApiDoc, openapi: OpenApiDoc): AsyncMessage[] => {
  const components = obj(obj(asyncapi.components).messages);
  const channels = obj(asyncapi.channels);
  const operations = obj(asyncapi.operations);
  const schemas = obj(obj(openapi.components).schemas);

  return Object.entries(components).map(([key, m]) => {
    const msg = obj(m);
    const schemaRef = str(obj(obj(msg.payload).schema).$ref);
    const schemaName = lastSegment(schemaRef);

    const usedOn = Object.entries(channels)
      .filter(([, ch]) => Object.keys(obj(obj(ch).messages)).some((k) => resolveMessageRef(asyncapi, obj(obj(ch).messages)[k]) === key))
      .map(([id, ch]) => {
        const address = obj(ch).address;
        return { id, address: typeof address === 'string' ? address : null, protocol: channelProtocol(asyncapi, obj(ch)) };
      });

    const ops = Object.entries(operations)
      .filter(([, op]) => {
        const o = obj(op);
        const refs = [...(Array.isArray(o.messages) ? o.messages : []), ...(Array.isArray(obj(o.reply).messages) ? (obj(o.reply).messages as unknown[]) : [])];
        return refs.some((r) => resolveMessageRef(asyncapi, r) === key);
      })
      .map(([id, op]) => ({ id, action: obj(op).action === 'receive' ? ('receive' as const) : ('send' as const) }));

    const examples = (Array.isArray(msg.examples) ? msg.examples : []).map((e, i): Example => {
      const ex = obj(e);
      const summary = str(ex.summary);
      return { name: str(ex.name) || `example-${i}`, ...(summary ? { summary } : {}), value: ex.payload };
    });

    return {
      key,
      name: str(msg.name) || key,
      title: str(msg.title),
      summary: str(msg.summary),
      schemaName,
      schema: obj(schemas[schemaName]),
      channels: usedOn,
      operations: ops,
      examples,
    };
  });
};
