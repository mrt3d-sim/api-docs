import { expect, test } from '@playwright/test';
import { viewports } from './helpers.ts';

const targets = [
  { path: '/en/guides/demo-controls/', hash: '#inject-an-incident', text: 'Inject an incident' },
  { path: '/en/reference/stream/', hash: '#msg-delta', text: 'Delta' },
  { path: '/en/reference/stream/', hash: '#messages', text: 'Messages' },
];

for (const viewport of viewports) {
  test.describe(`contents list at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });

    for (const { path, hash, text } of targets) {
      test(`a deep link to ${path}${hash} marks its own heading`, async ({ page }) => {
        await page.goto(path + hash);
        const current =
          viewport.width < 1152
            ? page.locator('mobile-starlight-toc .display-current')
            : page.locator('starlight-toc a[aria-current="true"]');
        await expect(current).toHaveText(text);
        await page.waitForTimeout(500);
        await expect(current).toHaveText(text);
      });
    }
  });
}
