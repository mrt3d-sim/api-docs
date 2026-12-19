import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { open } from './helpers.ts';

const pages = [
  ...['/', '/guides/getting-started/', '/guides/architecture/', '/guides/demo-controls/', '/reference/rest/', '/reference/rest-examples/', '/reference/stream/', '/reference/content/', '/reference/content-examples/', '/guides/sign-in/', '/reference/auth/', '/reference/auth-examples/', '/reference/auth-grpc/', '/reference/auth-events/'].map((p) => `/en${p}`),
  '/',
  '/guides/getting-started/',
  '/guides/demo-controls/',
  '/reference/rest/',
  '/reference/stream/',
  '/reference/content/',
  '/guides/sign-in/',
  '/reference/auth-grpc/',
];

for (const colorScheme of ['light', 'dark'] as const) {
  for (const path of pages) {
    test(`WCAG 2.1 AA in ${colorScheme} on ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await open(page, path);
      // Expressive Code makes overflowing blocks focusable once they are laid out.
      await page.waitForFunction(() =>
        [...document.querySelectorAll('.expressive-code pre')].every((p) => p.scrollWidth <= p.clientWidth || p.hasAttribute('tabindex')),
      );
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
      const found = violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target} ${n.failureSummary?.split('\n')[1]}`));
      // Starlight names its search button "Search" and shows the shortcut beside it, which aria-keyshortcuts carries.
      expect(found.filter((f) => !f.startsWith('label-content-name-mismatch: button[data-open-modal'))).toEqual([]);
    });
  }
}

test('the REST page has one main landmark', async ({ page }) => {
  await open(page, '/en/reference/rest/#tag/control/POST/api/v1/control/speed');
  await expect(page.getByRole('main')).toHaveCount(1);
});

test('the empty Scalar checkboxes have a 3:1 edge token', async ({ page }) => {
  await open(page, '/en/reference/rest/#tag/control/POST/api/v1/control/speed');
  const box = page.locator('.scalar-card-checkbox-checkmark').first();
  const [shadow, token] = await box.evaluate((el) => {
    const probe = document.createElement('i');
    probe.style.color = 'var(--border-control)';
    el.append(probe);
    const color = getComputedStyle(probe).color;
    probe.remove();
    return [getComputedStyle(el).boxShadow, color];
  });
  expect(shadow).toContain(token);

  await page.getByRole('button', { name: /^Test Request/ }).first().click();
  const edge = page.locator('input[type="checkbox"].peer:visible + div > div:first-child').first();
  await expect(edge).toHaveCSS('opacity', '1');
  await expect(edge).toHaveCSS('border-top-color', token!);
});
