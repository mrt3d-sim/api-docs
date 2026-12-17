import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { expect, it } from 'vitest';
import { loadContracts } from '../../src/contracts/load.ts';
import { listOperations } from '../../src/contracts/model.ts';

it('names operations by method and path in the REST reference text', () => {
  const page = parse(readFileSync('dist/reference/rest/index.html', 'utf8'), { blockTextElements: { script: true } });
  const spec = page.querySelector('#openapi-spec')!.text;
  expect(spec).toContain('`GET /api/v1/stations/{station_id}/facilities` returns the ids that exist');
  expect(listOperations(loadContracts().openapi).filter((o) => spec.includes(`\`${o.operationId}\``))).toEqual([]);
});
