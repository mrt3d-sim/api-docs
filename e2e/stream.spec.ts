import { expect, test } from '@playwright/test';
import { expectDisclaimerAboveFold } from './helpers.ts';

const viewports = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

for (const viewport of viewports) {
  test.describe(`stream reference at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    test('disclaimer above the fold', async ({ page }) => {
      await page.goto('/reference/stream/');
      await expectDisclaimerAboveFold(page);
    });

    test('payload schema link opens the Scalar model without scrolling the window', async ({ page }) => {
      await page.goto('/reference/stream/');
      const link = page.locator('[data-schema-link]').first();
      const href = await link.getAttribute('href');
      expect(href).toMatch(/^\/reference\/rest\/#models\/[A-Za-z0-9_]+$/);
      await link.click();
      await page.locator('#scalar-root .scalar-app').waitFor();
      await expect(page).toHaveURL(new RegExp(`${href!.split('#')[1]}$`));
      const name = href!.split('/').pop()!;
      await expect(page.locator(`[id$="/models/${name}"]`).first()).toBeInViewport();
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
      await expectDisclaimerAboveFold(page);
    });
  });
}
