import { test } from '@playwright/test';
import { expectDisclaimerAboveFold, open, routes, viewports } from './helpers';

for (const viewport of viewports) {
  test.describe(`disclaimer at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    for (const path of routes()) {
      test(`once and above the fold on ${path}`, async ({ page }) => {
        await open(page, path);
        await expectDisclaimerAboveFold(page);
      });
    }
  });
}
