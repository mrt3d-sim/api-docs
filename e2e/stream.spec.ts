import { test } from '@playwright/test';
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
  });
}
