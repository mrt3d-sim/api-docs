import { expect, test } from '@playwright/test';
import { loadContracts } from '../src/contracts/load.ts';
import { listOperations } from '../src/contracts/model.ts';
import { expectDisclaimerAboveFold } from './helpers.ts';
import { containsPath } from './paths.ts';

const paths = [...new Set(listOperations(loadContracts().openapi).map((o) => o.path))];

const viewports = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

for (const viewport of viewports) {
  test.describe(`REST reference at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    test('scalar mounts, disclaimer stays above the fold, paths render, no external requests', async ({
      page,
    }) => {
      const hosts = new Set<string>();
      page.on('request', (req) => {
        const url = new URL(req.url());
        if (url.protocol === 'http:' || url.protocol === 'https:') hosts.add(url.hostname);
      });
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));

      await page.goto('/reference/rest/');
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

    test('clicking a Scalar sidebar entry does not scroll the window', async ({ page }) => {
      await page.goto('/reference/rest/');
      await page.locator('#scalar-root .scalar-app').waitFor();
      await page.locator('#scalar-root nav a[href="#tag/control/POST/api/v1/control/speed"], #scalar-root aside a[href="#tag/control/POST/api/v1/control/speed"]').first().click();
      await expect(page).toHaveURL(/#tag\/control\/POST\/api\/v1\/control\/speed$/);
      await page.waitForTimeout(500);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expectDisclaimerAboveFold(page);
    });

    test('a deep link does not scroll the window', async ({ page }) => {
      await page.goto('/reference/rest/#tag/control/POST/api/v1/control/speed');
      await page.locator('#scalar-root .scalar-app').waitFor();
      await page.waitForTimeout(1000);
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expectDisclaimerAboveFold(page);
    });

    test('the page is one viewport tall with one h1', async ({ page }) => {
      await page.goto('/reference/rest/');
      await page.locator('#scalar-root .scalar-app').waitFor();
      const { scroll, inner } = await page.evaluate(() => ({
        scroll: document.documentElement.scrollHeight,
        inner: window.innerHeight,
      }));
      expect(scroll).toBeLessThanOrEqual(inner);
      await expect(page.locator('h1:visible')).toHaveCount(1);
    });

    test('examples page keeps the disclaimer above the fold', async ({ page }) => {
      await page.goto('/reference/rest-examples/');
      await expectDisclaimerAboveFold(page);
    });
  });
}

test.describe('REST reference dark mode', () => {
  test.use({ viewport: { width: 1280, height: 800 }, colorScheme: 'dark' });

  test('scalar follows the site theme', async ({ page }) => {
    await page.goto('/reference/rest/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.locator('body')).toHaveClass(/dark-mode/);
    const bg = await page
      .locator('#scalar-root .scalar-app')
      .evaluate((el) => getComputedStyle(el).backgroundColor);
    const [r, g, b] = bg.match(/\d+/g)!.map(Number);
    expect(Math.max(r!, g!, b!)).toBeLessThan(80);
    await expectDisclaimerAboveFold(page);

    await page.evaluate(() => {
      document.documentElement.dataset.theme = 'light';
    });
    await expect(page.locator('body')).toHaveClass(/light-mode/);
  });
});
