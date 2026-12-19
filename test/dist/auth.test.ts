import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { PROTO, loadGrpc } from '../../src/contracts/grpc.ts';
import { contractsDir, loadContracts } from '../../src/contracts/load.ts';
import { listMessages } from '../../src/contracts/model.ts';
import { DISCLAIMER } from '../../src/disclaimer.ts';

describe.each(['', 'en/'])('dist/%sreference/auth-grpc', (prefix) => {
  const html = parse(readFileSync(`dist/${prefix}reference/auth-grpc/index.html`, 'utf8'));
  const grpc = loadGrpc();
  const calls = grpc.services.flatMap((s) => s.calls);

  it('lists every call with the permission it needs, and links to its section', () => {
    const rows = html.querySelectorAll('[aria-label="Calls and permissions"] tbody tr').map((tr) => tr.querySelectorAll('td').map((td) => td.text));
    expect(rows).toEqual(
      grpc.services.flatMap((s) => s.calls.map((c) => [c.name, s.name, c.needs.replaceAll('`', '') || 'nothing beyond a sign-in'])),
    );
    for (const c of calls) expect(html.querySelector(`h3#call-${c.name}`)?.text).toBe(c.name);
  });

  it('shows the fields of every message and the values of every enum', () => {
    for (const m of [...calls.flatMap((c) => [c.request, c.response]), ...grpc.shared, ...grpc.enums]) {
      const table = html.querySelector(`[aria-label^="${m.name} "]`);
      expect(table?.querySelectorAll('tbody td:first-child').map((td) => td.text) ?? [], m.name).toEqual(m.fields.map((f) => f.name));
    }
  });

  it('has a target for every link inside the page', () => {
    const missing = html.querySelectorAll('main a[href^="#"]').filter((a) => !html.querySelector(`[id="${a.getAttribute('href')!.slice(1)}"]`));
    expect(missing.map((a) => a.getAttribute('href'))).toEqual([]);
  });

  it('shows the file, highlighted', () => {
    const code = html.querySelector('pre[data-language=proto]')!;
    expect(code.text).toContain('service UserService {');
    expect(code.text).toContain('message GetAuditEventResponse {');
    expect(code.innerHTML.match(/<span style=/g)?.length).toBeGreaterThan(1000);
  });
});

it('offers the proto file as it is, disclaimer included', () => {
  const file = readFileSync('dist/auth/auth.proto', 'utf8');
  expect(file).toBe(readFileSync(join(contractsDir(), PROTO), 'utf8'));
  expect(file).toContain(DISCLAIMER);
});

it('shows every account event with its example, linked to the models of the auth API', () => {
  const html = parse(readFileSync('dist/en/reference/auth-events/index.html', 'utf8'));
  const { auth, authEvents } = loadContracts();
  expect(html.querySelector('#channel-userEvents')!.closest('section')!.text).toContain('A consumer keeps security_version as the floor of user_id');
  for (const m of listMessages(authEvents, auth)) {
    const section = html.querySelector(`#msg-${m.key}`)!.closest('section')!;
    expect(section.text).toContain('auth sends to api and cms');
    expect(section.querySelectorAll('[data-example]')).toHaveLength(m.examples.length);
    expect(section.querySelector('a[data-schema-link]')?.getAttribute('href')).toBe('/en/reference/auth/#models/UserEvent');
  }
});
