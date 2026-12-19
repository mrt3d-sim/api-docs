import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { stripCodes } from './format.ts';
import { contractsDir } from './load.ts';

export const PROTO = 'auth/proto/mrt3d/auth/v1/auth.proto';

type Location = { path?: number[]; leadingComments?: string; leadingDetachedComments?: string[] };
type Field = { name: string; number: number; label: string; type: string; typeName?: string };
type File = {
  name: string;
  package: string;
  messageType: { name: string; field?: Field[] }[];
  enumType: { name: string; value: { name: string; number: number }[] }[];
  service: { name: string; method: { name: string; inputType: string; outputType: string }[] }[];
  sourceCodeInfo: { location: Location[] };
};

/** `ref`: the name of the message or enum of this file that the type is. */
export type GrpcField = { name: string; type: string; ref?: string; number: number; comment: string };
export type GrpcMessage = { name: string; comment: string; fields: GrpcField[] };
export type GrpcCall = { name: string; needs: string; comment: string; request: GrpcMessage; response: GrpcMessage };
/** `text` has one row of one cell, `list` one cell per row, `table` two. */
export type CommentBlock = { kind: 'text' | 'list' | 'table'; rows: string[][] };
export type Grpc = {
  package: string;
  intro: string[];
  sections: { title: string; blocks: CommentBlock[] }[];
  services: { name: string; calls: GrpcCall[] }[];
  /** The messages that are not the request or response of one call. */
  shared: GrpcMessage[];
  enums: GrpcMessage[];
  source: string;
};

const join1 = (lines: string[]): string => lines.map((l) => l.trim()).join(' ').trim();

const blocksOf = (lines: string[]): CommentBlock[] => {
  const blocks: CommentBlock[] = [];
  const add = (kind: CommentBlock['kind'], row: string[]) => {
    const last = blocks.at(-1);
    if (last?.kind !== kind) blocks.push({ kind, rows: [row] });
    else if (kind === 'text') last.rows[0]![0] += ` ${row[0]}`;
    else last.rows.push(row);
  };
  for (const line of lines) {
    const item = /^ {2}- (.+)$/.exec(line);
    const pair = /^ {2}(\S+) {2,}(\S.*)$/.exec(line);
    const row = blocks.at(-1)?.rows.at(-1);
    if (item) add('list', [item[1]!]);
    else if (pair) add('table', [pair[1]!, pair[2]!]);
    else if (/^ {3}/.test(line) && row) row[row.length - 1] += ` ${line.trim()}`;
    else add('text', [line.trim()]);
  }
  return blocks;
};

/** The comment at the top of the file: plain paragraphs, then titles with an indented text. */
export const parseHeader = (comment: string): Pick<Grpc, 'intro' | 'sections'> => {
  const intro: string[] = [];
  const sections: Grpc['sections'] = [];
  for (const paragraph of comment.replace(/^ /gm, '').trim().split(/\n\s*\n/)) {
    const [title = '', ...rest] = paragraph.split('\n');
    if (rest[0]?.startsWith('  ')) sections.push({ title, blocks: blocksOf(rest.map((l) => l.slice(2))) });
    else intro.push(join1([title, ...rest]));
  }
  return { intro, sections };
};

/** `Needs …` is how the proto names the permission of a call. */
export const splitNeeds = (comment: string): { needs: string; comment: string } => {
  const [, needs, rest] = /^Needs (.+?)\.(?:\s+(.*))?$/.exec(comment) ?? [];
  return needs ? { needs, comment: rest ?? '' } : { needs: '', comment };
};

/** The gRPC contract of `auth`, read with the comments of the proto. */
export const loadGrpc = (dir: string = contractsDir()): Grpc => {
  const abs = resolve(dir);
  const image = JSON.parse(
    execFileSync(resolve('node_modules/.bin/buf'), ['build', join(abs, 'auth'), '-o', '-#format=json'], {
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    }),
  ) as { file: File[] };
  const file = image.file.find((f) => PROTO.endsWith(f.name));
  if (!file) throw new Error(`no ${PROTO} in the output of buf build`);

  const locations = new Map(file.sourceCodeInfo.location.map((l) => [(l.path ?? []).join('.'), l]));
  // Numbers of descriptor.proto: 4 message, 5 enum, 6 service, 12 syntax; inside each of the first three, 2 is the member.
  const commentAt = (...path: number[]): string => join1((locations.get(path.join('.'))?.leadingComments ?? '').split('\n'));

  const messages = file.messageType.map((m, i): GrpcMessage => ({
    name: m.name,
    comment: commentAt(4, i),
    fields: (m.field ?? []).map((f, j) => {
      const name = f.typeName ? (f.typeName.split('.').pop() ?? '') : f.type.replace('TYPE_', '').toLowerCase();
      return {
        name: f.name,
        type: f.label === 'LABEL_REPEATED' ? `repeated ${name}` : name,
        ...(f.typeName?.startsWith(`.${file.package}.`) && { ref: name }),
        number: f.number,
        comment: commentAt(4, i, 2, j),
      };
    }),
  }));
  const messageOf = (typeName: string): GrpcMessage => {
    const message = messages.find((m) => `.${file.package}.${m.name}` === typeName);
    if (!message) throw new Error(`${typeName} is not a message of ${PROTO}`);
    return message;
  };
  const services = file.service.map((s, i) => ({
    name: s.name,
    calls: s.method.map((m, j): GrpcCall => ({
      name: m.name,
      ...splitNeeds(commentAt(6, i, 2, j)),
      request: messageOf(m.inputType),
      response: messageOf(m.outputType),
    })),
  }));
  const own = new Set(services.flatMap((s) => s.calls.flatMap((c) => [c.request, c.response])));

  return stripCodes({
    package: file.package,
    ...parseHeader(locations.get('12')?.leadingDetachedComments?.[0] ?? ''),
    services,
    shared: messages.filter((m) => !own.has(m)),
    enums: file.enumType.map((e, i) => ({
      name: e.name,
      comment: commentAt(5, i),
      fields: e.value.map((v, j) => ({ name: v.name, type: '', number: v.number, comment: commentAt(5, i, 2, j) })),
    })),
    source: readFileSync(join(abs, PROTO), 'utf8'),
  });
};
