import { describe, expect, it } from 'vitest';
import { loadGrpc, parseHeader, splitNeeds } from '../src/contracts/grpc.ts';

const grpc = loadGrpc();
const calls = grpc.services.flatMap((s) => s.calls);

describe('loadGrpc', () => {
  it('reads every service, call, message and enum of the file', () => {
    const count = (word: string) => grpc.source.match(new RegExp(`^ *${word} \\w+`, 'gm'))!.length;
    expect(grpc.services).toHaveLength(count('service'));
    expect(calls).toHaveLength(count('rpc'));
    expect(grpc.shared.length + calls.length * 2).toBe(count('message'));
    expect(grpc.enums).toHaveLength(count('enum'));
  });

  it('gives every call the permission it needs; only CheckPermission needs none', () => {
    expect(calls.filter((c) => !/`[a-z_]+\.[a-z_]+`/.test(c.needs)).map((c) => c.name)).toEqual(['CheckPermission']);
    expect(calls.find((c) => c.name === 'ListUsers')).toMatchObject({ needs: '`users.view`', comment: '' });
    expect(calls.find((c) => c.name === 'CreateUser')).toMatchObject({
      needs: '`users.create`, and `users.assign_roles` for the roles',
      comment: expect.stringMatching(/^Makes an account that cannot sign in until/),
    });
  });

  it('names the types, repeated fields and links of a message', () => {
    const { fields } = grpc.shared.find((m) => m.name === 'User')!;
    expect(fields.find((f) => f.name === 'status')).toEqual({ name: 'status', type: 'UserStatus', ref: 'UserStatus', number: 5, comment: '' });
    expect(fields.find((f) => f.name === 'role_codes')).toEqual({ name: 'role_codes', type: 'repeated string', number: 6, comment: 'Sorted.' });
    expect(fields.find((f) => f.name === 'created_at')).not.toHaveProperty('ref');
  });

  it('reads the rules and the reasons at the top of the file', () => {
    expect(grpc.sections.map((s) => s.title)).toEqual(['Who is acting', 'Sign-in credentials never pass here', 'Permissions', 'Request id', 'Errors']);
    const errors = grpc.sections.at(-1)!.blocks;
    expect(errors.map((b) => b.kind)).toEqual(['text', 'table', 'text']);
    expect(errors[1]!.rows.at(-1)).toEqual(['INVALID_ARGUMENT', expect.stringMatching(/^invalid_login, .*invalid_name, invalid_page, .*no_role, too_many_roles$/)]);
  });
});

describe('comments', () => {
  it('splits the header into paragraphs, lists and tables', () => {
    const header = ' One\n line.\n\n Title\n   Text\n   goes on:\n     - first\n       item\n     - second\n     KEY   a,\n           b\n   End.\n';
    expect(parseHeader(header)).toEqual({
      intro: ['One line.'],
      sections: [
        {
          title: 'Title',
          blocks: [
            { kind: 'text', rows: [['Text goes on:']] },
            { kind: 'list', rows: [['first item'], ['second']] },
            { kind: 'table', rows: [['KEY', 'a, b']] },
            { kind: 'text', rows: [['End.']] },
          ],
        },
      ],
    });
  });

  it('does not end the permission at the dot inside it', () => {
    expect(splitNeeds('Needs `a.b`.')).toEqual({ needs: '`a.b`', comment: '' });
    expect(splitNeeds('Needs `a.b`, or `c.d`. More. Text.')).toEqual({ needs: '`a.b`, or `c.d`', comment: 'More. Text.' });
    expect(splitNeeds('Whether it needs one.')).toEqual({ needs: '', comment: 'Whether it needs one.' });
  });
});
