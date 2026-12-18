import { expect, test } from '@playwright/test';
import { expectDisclaimerAboveFold, expectDisclaimerOneLine, open, routes, viewports } from './helpers';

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

for (const path of ['/', '/en/', '/reference/rest/', '/en/reference/rest/']) {
  test(`one line in a 32 px bar at 360x740 on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await open(page, path);
    await expectDisclaimerOneLine(page);
  });
}

for (const viewport of viewports) {
  test(`the bar leaves the end of a long page readable at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await open(page, '/guides/demo-controls/');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const bar = (await page.getByTestId('disclaimer').boundingBox())!;
    const last = (await page.locator('.main-frame footer').last().boundingBox())!;
    expect(last.y + last.height).toBeLessThanOrEqual(bar.y + 0.5);
  });
}

test('the REST reference ends above the bar', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await open(page, '/reference/rest/');
  const bar = (await page.getByTestId('disclaimer').boundingBox())!;
  const host = (await page.locator('#scalar-root').boundingBox())!;
  expect(host.y + host.height).toBeLessThanOrEqual(bar.y + 0.5);
});
