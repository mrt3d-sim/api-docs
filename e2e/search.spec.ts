import { expect, test } from '@playwright/test';
import { loadGrpc } from '../src/contracts/grpc.ts';
import { loadContracts } from '../src/contracts/load.ts';
import { listMessages, listOperations, operationAnchor } from '../src/contracts/model.ts';
import { REST_APIS } from '../src/contracts/rest-apis.ts';

const contracts = loadContracts();
const operations = REST_APIS.flatMap(({ slug, doc }) => listOperations(contracts[doc]).map((o) => ({ ...o, slug })));
const messages = [
  ...listMessages(contracts.asyncapi, contracts.openapi).map((m) => ({ ...m, page: 'stream' })),
  ...listMessages(contracts.authEvents, contracts.auth).map((m) => ({ ...m, page: 'auth-events' })),
];
const calls = loadGrpc().services.flatMap((s) => s.calls);

test('every message, operation and gRPC call has a search result at its own anchor', async ({ page }) => {
  await page.goto('/en/');
  const wanted = [
    ...messages.map((m) => ({ query: m.title, url: `/en/reference/${m.page}/#msg-${m.key}` })),
    ...calls.map((c) => ({ query: c.name, url: `/en/reference/auth-grpc/#call-${c.name}` })),
    ...operations.flatMap((o) => [
      { query: o.summary, url: `/en/reference/${o.slug}/#${operationAnchor(o)}` },
      { query: `${o.method} ${o.path}`, url: `/en/reference/${o.slug}/#${operationAnchor(o)}` },
      { query: o.summary, url: `/en/reference/${o.slug}-examples/#op-${o.operationId}` },
    ]),
  ];
  const missing = await page.evaluate(async (list) => {
    const path = '/pagefind/pagefind.js';
    const pagefind = await import(path);
    const out: string[] = [];
    for (const { query, url } of list) {
      const { results } = await pagefind.search(query);
      const pages = await Promise.all(results.map((r: { data: () => Promise<{ sub_results: { url: string }[] }> }) => r.data()));
      if (!pages.some((p) => p.sub_results.some((s: { url: string }) => s.url === url))) out.push(`${query} -> ${url}`);
    }
    return out;
  }, wanted);
  expect(missing).toEqual([]);
});

test('a control operation comes before its stream message', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: 'Search' }).click();
  for (const { query, summary } of [
    { query: 'inject incident', summary: 'Inject a simulated incident' },
    { query: 'set simulation speed', summary: 'Set simulation speed' },
  ]) {
    await page.locator('#starlight__search input').fill(query);
    const links = page.locator('#starlight__search .pagefind-ui__result-link');
    await expect(links.nth(0)).toHaveText('REST API reference');
    await expect(links.nth(1)).toHaveText(summary);
  }
});

for (const { query, href, target } of [
  { query: 'delta', href: '/en/reference/stream/#msg-delta', target: '#msg-delta' },
  {
    query: 'set simulation speed',
    href: '/en/reference/rest/#tag/control/POST/api/v1/control/speed',
    target: '#scalar-root [id$="tag/control/POST/api/v1/control/speed"]',
  },
]) {
  test(`searching "${query}" opens it at its heading`, async ({ page }) => {
    await page.goto('/en/');
    await page.getByRole('button', { name: 'Search' }).click();
    await page.locator('#starlight__search input').fill(query);
    await page.locator(`#starlight__search a[href="${href}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`${href}$`));
    await expect(page.locator(target)).toHaveCount(1);
    await expect(page.locator(target)).toBeInViewport();
  });
}
