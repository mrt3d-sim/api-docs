import { expect, test, type Page } from '@playwright/test';
import { routes } from './helpers.ts';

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

test('the apps that a guide names open with the current theme and language too', async ({ page }) => {
  // No page of an app: the api, RabbitMQ, the mail of the local stack, and two addresses of auth that only programs open.
  const OTHERS = /^(https:\/\/github\.com\/.*|http:\/\/localhost:(8080|8025|15672|8083\/(\.well-known\/jwks\.json|google\/callback)))$/;
  const links = page.locator('main a[href^="http"]');
  let count = 0;
  for (const path of routes().filter((p) => p.includes('/guides/'))) {
    const choice = `theme=dark&lang=${path.startsWith('/en/') ? 'en' : 'id'}`;
    await page.goto(`${path}?${choice}`);
    const apps = (await links.evaluateAll((all) => all.map((a) => a.getAttribute('href')!))).filter((href) => !OTHERS.test(href));
    for (const href of apps) expect(href, path).toContain(choice);
    count += apps.length;
  }
  expect(count).toBeGreaterThan(0);
  await page.goto('/en/guides/mock-modes/');
  await expect(links.filter({ hasText: 'http://localhost:5173/?mockRate=10' })).toHaveAttribute('href', 'http://localhost:5173/?mockRate=10&theme=dark&lang=en');
});

test('the phone menu has no website link; the brand stays in the header', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/guides/getting-started/');
  await expect(brand(page)).toBeVisible();
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(page.locator('#starlight__sidebar').getByRole('link', { name: /website/i })).toHaveCount(0);
});

// Decision 156: search, then language, then theme, in the header and the phone menu; 36 px, 44 px on touch and < 600 px.
const controls = (page: Page, scope: string) => [
  page.locator(scope).getByRole('button', { name: /^Language:/ }),
  page.locator(scope).getByRole('button', { name: /^Theme:/ }),
];
const boxes = (page: Page, scope: string) => Promise.all(controls(page, scope).map(async (c) => (await c.boundingBox())!));

test('the header holds search, language and theme in that order, 36 px square, each with a tooltip', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/en/guides/getting-started/');
  const search = (await page.locator('header').getByRole('button', { name: /search/i }).boundingBox())!;
  const [lang, theme] = await boxes(page, 'header .right-group');
  expect(search.x < lang!.x && lang!.x < theme!.x).toBe(true);
  for (const box of [lang!, theme!]) expect([box.width, box.height]).toEqual([36, 36]);

  const [langButton, themeButton] = controls(page, 'header .right-group');
  await langButton!.focus();
  await page.keyboard.press('Tab');
  await expect(themeButton!).toBeFocused();
  await expect(themeButton!.locator('.tip')).toHaveText('Theme: Match system');
  await expect(themeButton!.locator('.tip')).toBeVisible();
  await expect(themeButton!).not.toHaveAttribute('title');
});

test('the phone menu holds language, then theme, 44 px', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/en/guides/getting-started/');
  await page.getByRole('button', { name: 'Menu' }).click();
  const [lang, theme] = await boxes(page, '.mobile-preferences');
  expect(lang!.x).toBeLessThan(theme!.x);
  for (const box of [lang!, theme!]) expect([box.width, box.height]).toEqual([44, 44]);
});
