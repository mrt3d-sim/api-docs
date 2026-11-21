import { readFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { expectDisclaimerAboveFold, viewports } from './helpers';

const SITEMAP = 'dist/sitemap-0.xml';

function routes(): string[] {
  const paths = new Set<string>(['/404']);
  let xml: string;
  try {
    xml = readFileSync(SITEMAP, 'utf8');
  } catch {
    throw new Error(`${SITEMAP} missing: run pnpm build first (pnpm e2e does this)`);
  }
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) paths.add(new URL(m[1]!).pathname);
  return [...paths];
}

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
