import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { expect, it } from 'vitest';
import { loadContracts } from '../../src/contracts/load.ts';
import { listOperations } from '../../src/contracts/model.ts';
import { UI } from '../../src/i18n.ts';

it('names operations by method and path in the REST reference text', () => {
  const page = parse(readFileSync('dist/reference/rest/index.html', 'utf8'), { blockTextElements: { script: true } });
  const spec = page.querySelector('#openapi-spec')!.text;
  expect(spec).toContain('`GET /api/v1/stations/{station_id}/facilities` returns the ids that exist');
  expect(listOperations(loadContracts().openapi).filter((o) => spec.includes(`\`${o.operationId}\``))).toEqual([]);
});

it.each([
  ['reference/content', 'contentNote'],
  ['reference/content-examples', 'contentNote'],
  ['reference/auth', 'authNote'],
  ['reference/auth-examples', 'authNote'],
] as const)('says in both languages whose API %s is', (path, note) => {
  for (const [file, t] of [[`dist/${path}/index.html`, UI.id], [`dist/en/${path}/index.html`, UI.en]] as const) {
    expect(readFileSync(file, 'utf8'), file).toContain(t[note]);
  }
});
