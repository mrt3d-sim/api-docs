import { readFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { describe, expect, it } from 'vitest';
import { loadContracts } from '../../src/contracts/load.ts';
import { listOperations } from '../../src/contracts/model.ts';
import { REST_APIS } from '../../src/contracts/rest-apis.ts';

describe.each(REST_APIS)('dist/reference/$slug-examples', ({ slug, doc }) => {
  const html = parse(readFileSync(`dist/reference/${slug}-examples/index.html`, 'utf8'));
  const operations = listOperations(loadContracts()[doc]);

  it('lists every operation in the on-this-page nav', () => {
    const hrefs = html.querySelectorAll('starlight-toc a').map((a) => a.getAttribute('href'));
    for (const op of operations) expect(hrefs).toContain(`#op-${op.operationId}`);
  });

  it('labels no example just "default"', () => {
    const labels = html.querySelectorAll('.example-title').map((t) => t.text.trim());
    expect(labels.length).toBeGreaterThan(0);
    expect(labels.filter((l) => /(^|: )default$/.test(l))).toEqual([]);
  });

  it('links a repeated long payload to its first place', () => {
    const targets = html.querySelectorAll('p[data-example] a').map((a) => a.getAttribute('href'));
    expect(targets).toEqual(slug === 'content' ? ['#op-getLatestRelease', '#op-getLatestRelease'] : []);
  });

  it('has operations', () => {
    expect(operations.length).toBeGreaterThan(0);
  });

  for (const op of operations) {
    describe(`${op.method} ${op.path}`, () => {
      const heading = html.querySelector(`h3#op-${op.operationId}`);
      const section = heading?.closest('section');

      it('has an anchored section with the method and path', () => {
        expect(heading?.text).toBe(op.summary);
        expect(section!.text).toContain(`${op.method.toUpperCase()} ${op.path}`);
      });

      it('has one example block per request and response example', () => {
        const expected =
          op.requestExamples.length + op.responses.reduce((n, r) => n + r.examples.length, 0);
        expect(section!.querySelectorAll('[data-example]').length).toBe(expected);
      });
    });
  }
});
