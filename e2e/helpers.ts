import { expect, type Page } from '@playwright/test';
import { DISCLAIMER } from '../src/disclaimer';

export const viewports = [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
];

export async function expectDisclaimerAboveFold(page: Page): Promise<void> {
  const el = page.locator('[data-testid=disclaimer]');
  await expect(el).toBeVisible();
  const text = ((await el.textContent()) ?? '').replace(/\s+/g, ' ').trim();
  expect(text).toBe(DISCLAIMER);
  await expect(el).toHaveCSS('background-color', 'rgb(17, 23, 33)');

  const box = await el.boundingBox();
  const viewport = page.viewportSize();
  expect(box).not.toBeNull();
  expect(viewport).not.toBeNull();
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(viewport!.height);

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
