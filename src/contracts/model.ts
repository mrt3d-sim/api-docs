import type { AsyncApiDoc, OpenApiDoc } from './load.ts';

export type Example = { name: string; summary?: string; value: unknown };

export type RestParameter = { name: string; in: 'path' | 'query' | 'header'; required: boolean; description: string; value: string };

export type RestOperation = {
  method: string;
  path: string;
  operationId: string;
  summary: string;
  description: string;
  tag: string;
  parameters: RestParameter[];
  /** Accepts a bearer key. */
  bearer: boolean;
  requestExamples: Example[];
  /** The examples are the fields of a form, not a JSON body. */
  form: boolean;
  responses: { status: string; description: string; examples: Example[] }[];
};

export type AsyncChannel = {
  id: string;
  title: string;
  address: string | null;
  protocol: string;
  /** Local address to connect to, for a channel with a URL path. */
  url: string | null;
  description: string;
  /** What the contract says about sending and handling its messages. */
  operations: string[];
  messages: string[];
};

export type AsyncMessage = {
  key: string;
  name: string;
  title: string;
  summary: string;
  description?: string;
  schemaName: string;
  schema: object;
  channels: { id: string; address: string | null; protocol: string }[];
  operations: { id: string; action: 'send' | 'receive'; role: 'message' | 'reply' }[];
  examples: Example[];
};

export type Obj = Record<string, unknown>;

export const obj = (v: unknown): Obj => (v && typeof v === 'object' ? (v as Obj) : {});
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
export const refName = (ref: string): string => ref.split('/').pop() ?? '';
export const modelHref = (name: string, base = '', api = 'rest'): string => `${base}/reference/${api}/#models/${name}`;
export const operationAnchor = (o: Pick<RestOperation, 'tag' | 'method' | 'path'>): string => `tag/${o.tag}/${o.method}${o.path}`;

const resolveLocal = (doc: Obj, ref: string): Obj => {
  let cur: unknown = doc;
  for (const part of ref.replace(/^#\//, '').split('/')) cur = obj(cur)[part];
  return obj(cur);
};

const deref = (doc: Obj, node: unknown): Obj => {
  const n = obj(node);
  return typeof n.$ref === 'string' && n.$ref.startsWith('#/') ? resolveLocal(doc, n.$ref) : n;
};

const mediaExamples = (doc: Obj, media: Obj): Example[] => {
  if ('example' in media) return [{ name: 'default', value: media.example }];
  return Object.entries(obj(media.examples)).map(([name, e]) => {
    const ex = deref(doc, e);
    const summary = str(ex.summary);
    return { name, ...(summary ? { summary } : {}), value: ex.value };
  });
};

const FORM = 'application/x-www-form-urlencoded';
const examplesOf = (doc: Obj, container: Obj, type = 'application/json'): Example[] =>
  mediaExamples(doc, obj(obj(deref(doc, container).content)[type]));

const listParameters = (doc: Obj, params: unknown): RestParameter[] =>
  (Array.isArray(params) ? params : []).map((ref) => {
    const p = deref(doc, ref);
    return {
      name: str(p.name),
      in: p.in as RestParameter['in'],
      required: p.required === true,
      description: str(p.description),
      // A parameter without an example gets the smallest value its schema allows.
      value: String(p.example ?? deref(doc, p.schema).minimum ?? ''),
    };
  });

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];

export const listOperations = (openapi: OpenApiDoc): RestOperation[] => {
  const out: RestOperation[] = [];
  const schemes = obj(obj(openapi.components).securitySchemes);
  for (const [path, item] of Object.entries(obj(openapi.paths))) {
    for (const method of METHODS) {
      const op = obj(obj(item)[method]);
      if (!Object.keys(op).length) continue;
      const form = FORM in obj(deref(openapi, op.requestBody).content);
      const tags = Array.isArray(op.tags) ? op.tags : [];
      out.push({
        method: method.toUpperCase(),
        path,
        operationId: str(op.operationId),
        summary: str(op.summary),
        description: str(op.description),
        tag: str(tags[0]),
        parameters: listParameters(openapi, op.parameters),
        bearer: (Array.isArray(op.security) ? op.security : [])
          .flatMap((s) => Object.keys(obj(s)))
          .some((name) => obj(schemes[name]).scheme === 'bearer'),
        requestExamples: examplesOf(openapi, obj(op.requestBody), form ? FORM : undefined),
        form,
        responses: Object.entries(obj(op.responses)).map(([status, r]) => {
          const resp = deref(openapi, r);
          return { status, description: str(resp.description), examples: examplesOf(openapi, resp) };
        }),
      });
    }
  }
  return out;
};

/** Text that names an operation id, which no page or collection shows, gets its method and path instead. */
export const nameOperations = (openapi: OpenApiDoc): OpenApiDoc =>
  JSON.parse(
    listOperations(openapi).reduce((json, o) => json.replaceAll(`\`${o.operationId}\``, `\`${o.method} ${o.path}\``), JSON.stringify(openapi)),
  ) as OpenApiDoc;

/** Names every form of a `oneOf`, because the reference shows one at a time. With a discriminator it names them itself. */
export const nameForms = <T>(node: T): T => {
  if (Array.isArray(node)) return node.map(nameForms) as T;
  if (!node || typeof node !== 'object') return node;
  const out = Object.fromEntries(Object.entries(node).map(([key, v]) => [key, key.startsWith('example') ? v : nameForms(v)]));
  const names = (Array.isArray(out.oneOf) ? out.oneOf.map(obj) : []).map((f) => str(f.title) || refName(str(f.$ref))).filter(Boolean);
  if (names.length < 2 || out.discriminator) return out as T;
  const forms = `One of ${names.length} forms: ${names.map((n) => `\`${n}\``).join(', ')}. Press the name below to see another.`;
  return { ...out, description: [str(out.description), forms].filter(Boolean).join(' ') } as T;
};

const channelUrl = (asyncapi: Obj, channel: Obj): string | null => {
  const server = deref(asyncapi, Array.isArray(channel.servers) ? channel.servers[0] : undefined);
  const address = str(channel.address);
  return address.startsWith('/') && str(server.host) ? `${str(server.protocol)}://${str(server.host)}${address}` : null;
};

/** Who sends an operation's messages to whom, from its `Producer x, consumer y.` summary. */
export const operationFlow = (asyncapi: AsyncApiDoc, { id, role }: { id: string; role: 'message' | 'reply' }): string => {
  const summary = str(obj(obj(asyncapi.operations)[id]).summary);
  const [, producer, consumer] = /^Producer (.+), consumers? (.+)\.$/.exec(summary) ?? [];
  if (!producer || !consumer) return summary;
  return role === 'reply' ? `${consumer} replies to ${producer}` : `${producer} sends to ${consumer}`;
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
  return r.startsWith('#/components/messages/') ? refName(r) : '';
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
    if (!schemaRef) throw new Error(`message ${key}: payload has no schema $ref`);
    const schemaName = refName(schemaRef);

    const usedOn = Object.entries(channels)
      .filter(([, ch]) => Object.keys(obj(obj(ch).messages)).some((k) => resolveMessageRef(asyncapi, obj(obj(ch).messages)[k]) === key))
      .map(([id, ch]) => {
        const address = obj(ch).address;
        return { id, address: typeof address === 'string' ? address : null, protocol: channelProtocol(asyncapi, obj(ch)) };
      });

    const ops = Object.entries(operations).flatMap(([id, op]) => {
      const o = obj(op);
      const action = o.action === 'receive' ? ('receive' as const) : ('send' as const);
      const flipped = action === 'receive' ? ('send' as const) : ('receive' as const);
      const direct = Array.isArray(o.messages) ? o.messages : [];
      const replies = Array.isArray(obj(o.reply).messages) ? (obj(o.reply).messages as unknown[]) : [];
      const out: AsyncMessage['operations'] = [];
      if (direct.some((r) => resolveMessageRef(asyncapi, r) === key)) out.push({ id, action, role: 'message' });
      if (replies.some((r) => resolveMessageRef(asyncapi, r) === key)) out.push({ id, action: flipped, role: 'reply' });
      return out;
    });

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
      ...(str(msg.description) ? { description: str(msg.description) } : {}),
      schemaName,
      schema: obj(schemas[schemaName]),
      channels: usedOn,
      operations: ops,
      examples,
    };
  });
};

export const listChannels = (asyncapi: AsyncApiDoc): AsyncChannel[] =>
  Object.entries(obj(asyncapi.channels)).map(([id, c]) => {
    const ch = obj(c);
    return {
      id,
      title: str(ch.title) || id,
      address: typeof ch.address === 'string' ? ch.address : null,
      protocol: channelProtocol(asyncapi, ch),
      url: channelUrl(asyncapi, ch),
      description: str(ch.description),
      operations: Object.values(obj(asyncapi.operations)).map(obj)
        .filter((o) => refName(str(obj(o.channel).$ref)) === id)
        .map((o) => str(o.description)),
      messages: Object.keys(obj(ch.messages)),
    };
  });
