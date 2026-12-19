import { expect, test } from '@playwright/test';
import { loadContracts } from '../src/contracts/load.ts';
import { listOperations } from '../src/contracts/model.ts';
import { REST_APIS } from '../src/contracts/rest-apis.ts';
import { UI } from '../src/i18n.ts';
import { expectDisclaimerAboveFold, viewports } from './helpers.ts';
import { containsPath } from './paths.ts';

const SPEED = '#tag/control/POST/api/v1/control/speed';
const contracts = loadContracts();

for (const viewport of viewports) {
  test.describe(`REST reference at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    for (const { slug, doc } of REST_APIS) {
      test(`${slug}: scalar mounts, disclaimer stays above the fold, paths render, no external requests`, async ({
        page,
      }) => {
        const paths = [...new Set(listOperations(contracts[doc]).map((o) => o.path))];
        const hosts = new Set<string>();
        page.on('request', (req) => {
          const url = new URL(req.url());
          if (url.protocol === 'http:' || url.protocol === 'https:') hosts.add(url.hostname);
        });
        const errors: string[] = [];
        page.on('pageerror', (e) => errors.push(e.message));

        await page.goto(`/en/reference/${slug}/`);
        await page.locator('.scalar-app').first().waitFor({ state: 'attached' });
        await expect(page.locator('#scalar-root .scalar-app')).toBeVisible();
        await expectDisclaimerAboveFold(page);

        // Scalar renders operations lazily as they scroll into view; scroll its container to the end
        // while collecting rendered text, then require every contract path to have been seen.
        const seen = new Set<string>();
        const root = page.locator('#scalar-root');
        const scrollers = await root.evaluateHandle((el) =>
          [el, ...el.querySelectorAll('*')].filter(
            (n) => n instanceof HTMLElement && n.scrollHeight > n.clientHeight + 50,
          ),
        );
        const count = await scrollers.evaluate((a) => a.length);
        for (let step = 0; step < 200 && seen.size < paths.length; step++) {
          const text = await root.innerText();
          for (const p of paths) if (containsPath(text, p)) seen.add(p);
          const moved = await scrollers.evaluate(
            (a, n) => {
              let m = false;
              for (const el of a as HTMLElement[]) {
                const before = el.scrollTop;
                el.scrollTop += 600;
                if (el.scrollTop !== before) m = true;
              }
              return n >= 0 && m;
            },
            count,
          );
          if (!moved) break;
          await page.waitForTimeout(50);
        }
        expect(paths.filter((p) => !seen.has(p))).toEqual([]);
        await expect(page.getByText('Ask AI')).toHaveCount(0);

        await page.waitForLoadState('networkidle');
        expect(errors).toEqual([]);
        expect([...hosts].filter((h) => h !== 'localhost' && h !== '127.0.0.1')).toEqual([]);
        await expectDisclaimerAboveFold(page);
      });
    }

    test('a sidebar operation opens in Scalar without scrolling the window', async ({ page }) => {
      await page.goto('/en/reference/rest/');
      await page.locator('#scalar-root h1').waitFor();
      if (viewport.width < 800) await page.getByRole('button', { name: 'Menu' }).click();
      const link = page.locator(`#starlight__sidebar a[href$="${SPEED}"]`);
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${SPEED}$`));
      await expect(page.locator(`[id$="${SPEED.slice(1)}"]`).first()).toBeInViewport();
      await expect(link).toHaveAttribute('aria-current', 'location');
      if (viewport.width < 800) await expect(page.locator('#starlight__sidebar')).toBeHidden();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expectDisclaimerAboveFold(page);
    });

    test('the scroll keys work on a fresh load, and the first Tab reaches the skip link', async ({ page }) => {
      await page.goto('/en/reference/rest/');
      await page.locator('#scalar-root h1').waitFor();
      const root = page.locator('#scalar-root');
      await expect(root).toBeFocused();
      await expect(root).toHaveCSS('outline-style', 'none');
      await page.keyboard.press('PageDown');
      await expect.poll(() => root.evaluate((el) => el.scrollTop)).toBeGreaterThan(200);
      await page.keyboard.press('Tab');
      const skip = page.locator('a.sl-skip-link');
      await expect(skip).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(root).toBeFocused();
      await page.keyboard.press('Tab');
      await expect(skip).not.toBeFocused();
      expect(await root.evaluate((el) => el.contains(document.activeElement))).toBe(true);
    });

    test('the sidebar marker survives the request client', async ({ page }) => {
      await page.goto(`/en/reference/rest/${SPEED}`);
      const link = page.locator(`#starlight__sidebar a[href$="${SPEED}"]`);
      await expect(link).toHaveAttribute('aria-current', 'location');
      await page.getByRole('button', { name: /Test Request/ }).first().click();
      const client = page.getByRole('button', { name: /^Send Request/ });
      await expect(client).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(client).toBeHidden();
      await expect(link).toHaveAttribute('aria-current', 'location');
    });

    test('a deep link does not scroll the window', async ({ page }) => {
      await page.goto(`/en/reference/rest/${SPEED}`);
      await page.locator('#scalar-root .scalar-app').waitFor();
      await page.waitForTimeout(1000);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expectDisclaimerAboveFold(page);
    });

    test('the page is one viewport tall with one h1', async ({ page }) => {
      await page.goto('/en/reference/rest/');
      await page.locator('#scalar-root .scalar-app').waitFor();
      const { scroll, inner } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollHeight,
        inner: window.innerHeight,
      }));
      expect(scroll).toBeLessThanOrEqual(inner);
      await expect(page.locator('h1:visible')).toHaveCount(1);
    });

    test('examples page keeps the disclaimer above the fold', async ({ page }) => {
      await page.goto('/en/reference/rest-examples/');
      await expectDisclaimerAboveFold(page);
    });
  });
}

for (const { slug, doc } of REST_APIS) {
  test(`the ${slug} page has the contract title`, async ({ page }) => {
    await page.goto(`/en/reference/${slug}/`);
    await expect(page.locator('#scalar-root h1')).toHaveText((contracts[doc].info as { title: string }).title);
  });
}

for (const [prefix, { contentNote }] of [['', UI.id], ['/en', UI.en]] as const) {
  test(`${prefix}/reference/content/ says that the service is separate, and its links stay on its own contract`, async ({ page }) => {
    await page.goto(`${prefix}/reference/content/`);
    await expect(page.locator('#scalar-root').getByText(contentNote)).toBeVisible();
    await expect(page.locator('#scalar-root').getByRole('link', { name: 'YAML' })).toHaveAttribute('href', '/cms/openapi.yaml');
    const operation = page.locator('#starlight__sidebar a[href*="#tag/content/GET/api/v1/preview"]');
    await operation.click();
    await expect(page).toHaveURL(new RegExp(`${prefix}/reference/content/#tag/content/GET/api/v1/preview$`));
    await expect(operation).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('[id$="tag/content/GET/api/v1/preview"]').first()).toBeInViewport();
  });
}

test('a oneOf names its forms, and the name switches between them', async ({ page }) => {
  await page.goto('/en/reference/content/#models/LinkTarget');
  const model = page.locator('#scalar-root [id$="/models/LinkTarget-content"]');
  await expect(model).toContainText('One of 2 forms: App, Address.');
  await expect(model).toContainText('api-docs');
  await model.getByRole('button', { name: /One of/ }).click();
  await page.getByRole('option', { name: 'Address' }).click();
  await expect(model).toContainText('An https address, or a path on this site');
});

test('a model link leaves space between the disclaimer and the model', async ({ page }) => {
  await page.goto('/en/reference/rest/#models/Delta');
  const model = page.locator('#scalar-root [id$="/models/Delta"]');
  const gap = () =>
    model.evaluate((el) => el.getBoundingClientRect().top - document.querySelector('#scalar-root')!.getBoundingClientRect().top);
  await expect.poll(gap).toBeLessThan(100);
  expect(await gap()).toBeGreaterThanOrEqual(12);
});

test('the REST page says that it is loading, and the line goes away', async ({ page }) => {
  let release = (): void => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/_astro/_api_*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/en/reference/rest/', { waitUntil: 'commit' });
  await expect(page.getByText('Loading the REST reference…')).toBeVisible();
  release();
  await page.locator('#scalar-root h1').waitFor();
  await expect(page.locator('.scalar-status')).toHaveCount(0);
});

test('the REST page offers the examples and the YAML when its script does not load', async ({ page }) => {
  await page.route('**/_astro/_api_*.js', (route) => route.abort());
  await page.goto('/en/reference/rest/');
  const failed = page.getByRole('alert');
  await expect(failed).toContainText('did not load');
  await expect(failed.getByRole('link', { name: 'REST examples' })).toBeVisible();
  await expect(failed.getByRole('link', { name: 'OpenAPI YAML' })).toBeVisible();
  await expect(page.getByText('Loading the REST reference…')).toBeHidden();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the REST page links to the examples and the YAML', async ({ page }) => {
    await page.goto('/en/reference/rest/');
    const note = page.locator('.scalar-status noscript p');
    await expect(note).toBeVisible();
    await expect(note.getByRole('link')).toHaveText(['REST examples', 'OpenAPI YAML']);
    await expect(page.getByText('Loading the REST reference…')).toBeHidden();
  });
});
