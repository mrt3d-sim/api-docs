import { expect, test, type Page } from '@playwright/test';

const WEB = 'http://localhost:4321/';
const brand = (page: Page, name = 'MRT3D Sim — website') => page.locator('header').getByRole('link', { name });

test('the brand links to the website with the current theme and language; no separate website link', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/en/guides/getting-started/');
  await expect(brand(page)).toBeVisible();
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=system&lang=en`);
  await expect(page.locator('header').getByRole('img')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Website', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: /^Theme:/ }).first().click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=dark&lang=en`);
});

test('the brand carries lang=id on Indonesian pages', async ({ page }) => {
  await page.goto('/guides/getting-started/');
  await expect(brand(page, 'MRT3D Sim — situs web')).toHaveAttribute('href', `${WEB}?theme=system&lang=id`);
});

test('a received theme and lang are kept on the next page and passed back to the website', async ({ page }) => {
  await page.goto('/en/?lang=en&theme=light');
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=light&lang=en`);
  await page.getByRole('link', { name: 'Architecture' }).first().click();
  await expect(page).toHaveURL(/\/en\/guides\/architecture\/$/);
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=light&lang=en`);
});

test('the phone menu has no website link; the brand stays in the header', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/guides/getting-started/');
  await expect(brand(page)).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#starlight__sidebar').getByRole('link', { name: /website/i })).toHaveCount(0);
});
