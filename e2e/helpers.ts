import { readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { DISCLAIMER } from '../src/disclaimer';

export const viewports = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
];

const SITEMAP = 'dist/sitemap-0.xml';

export function routes(): string[] {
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

/** Opens a page and waits for Scalar where the page hosts it. */
export async function open(page: Page, path: string): Promise<void> {
  await page.goto(path);
  if (path.startsWith('/reference/rest/')) await page.locator('#scalar-root h1').first().waitFor();
}

export async function expectDisclaimerAboveFold(page: Page): Promise<void> {
  const el = page.locator('[data-testid=disclaimer]');
  await expect(el).toBeVisible();
  const text = ((await el.textContent()) ?? '').replace(/\s+/g, ' ').trim();
  expect(text).toBe(DISCLAIMER);
  const visibleText = await page.locator('body').innerText();
  expect(visibleText.replace(/\s+/g, ' ').split(DISCLAIMER).length - 1).toBe(1);

  const box = await el.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  // Decision 131: the bar ends at the bottom edge of the viewport.
  expect(Math.abs(box!.y + box!.height - viewport!.height)).toBeLessThanOrEqual(1);

  const occluded = await el.evaluate((node) => {
    const range = document.createRange();
    const textNode = Array.from(node.querySelectorAll('*'))
      .flatMap((n) => Array.from(n.childNodes))
      .concat(Array.from(node.childNodes))
      .find((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? '').trim().length > 0);
    if (!textNode) return true;
    range.selectNodeContents(textNode);
    const r = range.getBoundingClientRect();
    const top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !(top && node.contains(top));
  });
  expect(occluded).toBe(false);
}
