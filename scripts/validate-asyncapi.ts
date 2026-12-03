import { resolve } from 'node:path';
import { fromFile, Parser } from '@asyncapi/parser';
import { OpenAPISchemaParser } from '@asyncapi/openapi-schema-parser';

const SEVERITIES = ['error', 'warning', 'info', 'hint'];

// Replaces `asyncapi validate --fail-severity warn` (platform decision 48): errors and warnings fail.
export const validateAsyncapi = async (asyncapiPath: string): Promise<string[]> => {
  const path = resolve(asyncapiPath);
  const parser = new Parser({ schemaParsers: [OpenAPISchemaParser()] });
  const { document, diagnostics } = await fromFile(parser, path).parse();
  const failing = diagnostics.filter((d) => d.severity <= 1);
  if (document !== undefined && failing.length === 0) return [];
  const lines = failing.map((d) => {
    const where = `${d.source ?? path}:${d.range.start.line + 1}:${d.range.start.character + 1}`;
    return `${where} ${SEVERITIES[d.severity] ?? d.severity} ${d.code} ${d.message} (${d.path.join('.')})`;
  });
  return lines.length ? lines : [`${path}: document could not be parsed`];
};
