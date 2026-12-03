import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { Ajv } from 'ajv';
import formats from 'ajv-formats';
import { parse } from 'yaml';

export const AJV_OPTIONS = { strict: false, allErrors: true };

type Json = any; // parsed YAML is untyped; narrowing every access would obscure the ported algorithm
type Located = [pointer: string, message: Json];

// The AsyncAPI parser does not check AsyncAPI 3 message examples; this closes that gap.
export const checkAsyncapiExamples = (asyncapiPath: string): string[] => {
  const load = (path: string): Json => parse(readFileSync(path, 'utf8'));
  const doc = load(asyncapiPath);

  const ajv = new Ajv(AJV_OPTIONS);
  (formats as unknown as { default: (a: Ajv) => void }).default(ajv);
  ajv.addSchema(load(join(dirname(asyncapiPath), 'openapi.yaml')), 'openapi.yaml');
  ajv.addSchema(doc, 'asyncapi.yaml');

  const messages: Record<string, Located> = {};
  for (const [name, msg] of Object.entries<Json>(doc.components?.messages ?? {})) {
    messages[name] = [`/components/messages/${name}`, msg];
  }
  for (const [channel, def] of Object.entries<Json>(doc.channels ?? {})) {
    for (const [name, msg] of Object.entries<Json>(def.messages ?? {})) {
      if (!msg.$ref) messages[`${channel}.${name}`] = [`/channels/${channel}/messages/${name}`, msg];
    }
  }

  const at = (pointer: string): Json =>
    pointer
      .slice(1)
      .split('/')
      .reduce((n: Json, k: string) => n?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], doc);

  const schemaRef = (pointer: string, node: Json) => {
    for (let i = 0; i < 10 && typeof node?.$ref === 'string' && node.$ref.startsWith('#/'); i++) {
      pointer = node.$ref.slice(1);
      node = at(pointer);
    }
    if (typeof node?.$ref === 'string' && node.$ref.startsWith('#/')) {
      throw new Error(`${pointer}: $ref chain too deep`);
    }
    return { $ref: `asyncapi.yaml#${pointer}${node?.schemaFormat ? '/schema' : ''}` };
  };

  const failures: string[] = [];
  const check = (label: string, schema: object, value: unknown) => {
    const validate = ajv.compile(schema);
    if (!validate(value)) failures.push(`${label}: ${ajv.errorsText(validate.errors)}`);
  };

  for (const [name, [pointer, msg]] of Object.entries(messages)) {
    (msg.examples ?? []).forEach((ex: Json, i: number) => {
      if (msg.payload && 'payload' in ex) {
        check(`${name}.examples[${i}].payload`, schemaRef(`${pointer}/payload`, msg.payload), ex.payload);
      }
      if (msg.headers && 'headers' in ex) {
        check(`${name}.examples[${i}].headers`, schemaRef(`${pointer}/headers`, msg.headers), ex.headers);
      }
    });
  }
  return failures;
};
