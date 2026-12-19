import { expect, test, type Page } from '@playwright/test';
import { open, routes } from './helpers.ts';

test.use({ viewport: { width: 390, height: 844 } });

/** Table words split over two lines, and tables wider than their box without a labelled, focusable scroller. */
const tableDefects = (page: Page) =>
  page.evaluate(() => {
    const defects: string[] = [];
    for (const table of document.querySelectorAll('main table')) {
      const scroller = table.closest<HTMLElement>('[role=region][aria-label][tabindex="0"]');
      const box = scroller ?? table.parentElement!;
      if (!scroller && box.scrollWidth > box.clientWidth + 1) defects.push(`unlabelled scroll: ${table.textContent?.slice(0, 40)}`);
      const walker = document.createTreeWalker(table, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const word of node.textContent!.matchAll(/[A-Za-z0-9_]+/g)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          if (new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1) defects.push(`broken word: ${word[0]}`);
        }
      }
    }
    return defects;
  });

const widerThanPage = (page: Page) =>
  page.evaluate(() => {
    const scalar = document.querySelector('#scalar-root');
    return [document.documentElement, ...(scalar ? [scalar, ...scalar.querySelectorAll('.references-rendered, main')] : [])]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => `${el.tagName}.${el.className}: ${el.scrollWidth} > ${el.clientWidth}`);
  });

for (const path of routes()) {
  test(`no horizontal overflow and no broken table words on ${path}`, async ({ page }) => {
    await open(page, path);
    const defects = new Set<string>();
    const scan = async () => {
      for (const d of [...(await tableDefects(page)), ...(await widerThanPage(page))]) defects.add(d);
    };
    await scan();
    // Scalar renders operations as they scroll into view.
    for (let i = 0; i < 80 && ['/reference/rest/', '/reference/content/', '/reference/auth/'].includes(path); i++) {
      const moved = await page.locator('#scalar-root').evaluate((root) => {
        const scroller = [root, ...root.querySelectorAll('*')].find((n) => n.scrollHeight > n.clientHeight + 50 && getComputedStyle(n).overflowY !== 'visible')!;
        const before = scroller.scrollTop;
        scroller.scrollTop += 800;
        return scroller.scrollTop !== before;
      });
      await scan();
      if (!moved) break;
    }
    expect([...defects]).toEqual([]);
  });
}

for (const path of ['/reference/rest-examples/', '/reference/stream/', '/reference/content-examples/', '/reference/auth-examples/', '/reference/auth-events/']) {
  test(`example payloads wrap, so none needs scrolling on ${path}`, async ({ page }) => {
    await page.goto(path);
    const blocks = await page.locator('.example-block pre').evaluateAll((pres) => pres.map((p) => p.scrollWidth - p.clientWidth));
    expect(blocks.length).toBeGreaterThan(0);
    expect(blocks.filter((over) => over > 0)).toEqual([]);
  });
}

test('the architecture diagram fits at 1280 px and is focusable where it scrolls', async ({ page }) => {
  await page.goto('/guides/architecture/');
  const diagram = page.locator('.expressive-code pre').first();
  await expect(diagram).toHaveAttribute('tabindex', '0');
  await page.setViewportSize({ width: 1280, height: 800 });
  expect(await diagram.evaluate((p) => p.scrollWidth - p.clientWidth)).toBeLessThanOrEqual(0);
});

test('schema descriptions keep a readable width', async ({ page }) => {
  await page.goto('/reference/stream/');
  const widths = await page.locator('table[data-schema-table] th:last-child').evaluateAll((cells) => cells.map((c) => c.clientWidth));
  expect(Math.min(...widths)).toBeGreaterThanOrEqual(255);
});

test('the open search leaves the disclaimer undimmed', async ({ page }) => {
  await page.goto('/en/');
  await page.getByRole('button', { name: 'Search' }).click();
  const bottom = await page.locator('site-search dialog').evaluate((d) => parseFloat(getComputedStyle(d, '::backdrop').bottom));
  const bar = (await page.getByTestId('disclaimer').boundingBox())!;
  expect(bottom).toBeGreaterThanOrEqual(bar.height);
});

test('a wide table scrolls with the keyboard inside its wrapper', async ({ page }) => {
  await page.goto('/reference/stream/');
  const table = page.getByRole('region', { name: /payload properties/ }).first();
  await table.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => table.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
});

test.describe('on touch', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('the REST code copy button shows and has a 44 px hit area', async ({ page }) => {
    await page.goto('/reference/rest/#tag/control/POST/api/v1/control/speed');
    const copy = page.getByRole('button', { name: 'Copy cURL code' }).first();
    await copy.waitFor({ state: 'attached' });
    await expect(copy).toHaveCSS('opacity', '1');
    const hit = await copy.evaluate((b) => {
      const s = getComputedStyle(b, '::after');
      return b.getBoundingClientRect().width - parseFloat(s.left) - parseFloat(s.right);
    });
    expect(hit).toBeGreaterThanOrEqual(44);
  });
});
