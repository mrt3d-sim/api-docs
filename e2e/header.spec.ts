import { expect, test } from '@playwright/test';

const WEB = 'http://localhost:4321/';

test('the header links to the website on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  const link = page.locator('header').getByRole('link', { name: 'Website' });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', WEB);
});

test('the phone menu links to the website', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/guides/getting-started/');
  await page.getByRole('button', { name: 'Menu' }).click();
  const link = page.locator('#starlight__sidebar').getByRole('link', { name: 'Website' });
  await link.scrollIntoViewIfNeeded();
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', WEB);
});
