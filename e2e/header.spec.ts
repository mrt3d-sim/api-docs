import { expect, test, type Page } from '@playwright/test';

const WEB = 'http://localhost:4321/';
const brand = (page: Page) => page.locator('header').getByRole('link', { name: 'MRT3D Sim — website' });

test('the brand links to the website with the current theme; no separate website link', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/guides/getting-started/');
  await expect(brand(page)).toBeVisible();
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=system`);
  await expect(page.locator('header').getByRole('img')).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Website', exact: true })).toHaveCount(0);

  await page.getByRole('button', { name: /^Theme:/ }).first().click();
  await page.getByRole('menuitemradio', { name: 'Dark' }).click();
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=dark`);
});

test('a received lang is stored and passed back to the website unchanged', async ({ page }) => {
  await page.goto('/?lang=id&theme=light');
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=light&lang=id`);
  await page.goto('/guides/architecture/');
  await expect(brand(page)).toHaveAttribute('href', `${WEB}?theme=light&lang=id`);
});

test('no language control: the site is English only', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.locator('starlight-lang-select')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /language|bahasa/i })).toHaveCount(0);
});

test('the phone menu has no website link; the brand stays in the header', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/guides/getting-started/');
  await expect(brand(page)).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#starlight__sidebar').getByRole('link', { name: /website/i })).toHaveCount(0);
});
