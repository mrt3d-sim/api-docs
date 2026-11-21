import { readFileSync, existsSync } from 'node:fs';
import { test } from '@playwright/test';
import { expectDisclaimerAboveFold } from './helpers';

const SITEMAP = 'dist/sitemap-0.xml';

function routes(): string[] {
  const paths = new Set<string>(['/404']);
  if (!existsSync(SITEMAP)) return ['/', ...paths];
  const xml = readFileSync(SITEMAP, 'utf8');
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) paths.add(new URL(m[1]!).pathname);
  return [...paths];
}

const viewports = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

for (const viewport of viewports) {
  test.describe(`disclaimer at ${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    for (const path of routes()) {
      test(`visible above the fold on ${path}`, async ({ page }) => {
        await page.goto(path);
        await expectDisclaimerAboveFold(page);
      });
    }
  });
}
