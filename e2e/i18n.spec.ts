import { expect, test, type Page } from '@playwright/test';
import { DISCLAIMER, DISCLAIMER_ID } from '../src/disclaimer.ts';
import { expectDisclaimerOneLine, prefs, setPrefs } from './helpers.ts';

// Decisions 143, 144 and 147: Indonesian at the root, English under /en/, one flag-only language menu.
const langButton = (page: Page) => page.locator('header').getByRole('button', { name: /^(Bahasa|Language):/ });
const stored = (page: Page) => page.evaluate(() => localStorage.getItem('lang'));

test('the root is Indonesian and /en/ is English, existing paths included', async ({ page }) => {
  await page.goto('/guides/getting-started/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Memulai');
  await expect(page.getByTestId('disclaimer')).toHaveText(DISCLAIMER_ID);
  await page.goto('/en/guides/getting-started/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Getting started');
  await expect(page.getByTestId('disclaimer')).toHaveText(DISCLAIMER);
});

test('the button shows the flag only, named and tooltipped in the page language', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(langButton(page)).toHaveAccessibleName('Bahasa: Bahasa Indonesia');
  await expect(langButton(page).locator('svg.flag')).toHaveCount(1);
  await expect(langButton(page).locator('svg.flag rect[fill="#CE1126"]')).toHaveCount(1);
  await langButton(page).hover();
  await expect(langButton(page).locator('.tip')).toBeVisible();
  await expect(langButton(page).locator('.tip')).toHaveText('Bahasa: Bahasa Indonesia');
  // The visible part is the flag: the tooltip is hidden until hover or focus.
  await page.mouse.move(5, 400);
  await expect(langButton(page).locator('.tip')).toBeHidden();

  await page.goto('/en/');
  await expect(langButton(page)).toHaveAccessibleName('Language: English');
  await expect(langButton(page).locator('svg.flag rect[fill="#012169"]')).toHaveCount(1);
});

test('the menu lists flag and endonym in its own lang and works from the keyboard', async ({ page }) => {
  await page.goto('/guides/architecture/');
  await langButton(page).focus();
  await page.keyboard.press('Enter');
  const items = page.getByRole('menuitemradio');
  await expect(items).toHaveText(['Bahasa Indonesia', 'English']);
  await expect(items.nth(0)).toHaveAttribute('lang', 'id');
  await expect(items.nth(1)).toHaveAttribute('lang', 'en');
  await expect(items.nth(0)).toHaveAttribute('aria-checked', 'true');
  await expect(items.nth(0)).toBeFocused();
  await expect(items.locator('svg.flag')).toHaveCount(2);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(langButton(page)).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(items.nth(1)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/en\/guides\/architecture\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  expect(await stored(page)).toBe('en');
});

test('switching keeps the page, the query and the theme; the choice persists', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/reference/stream/?theme=dark&focus=bhi');
  await langButton(page).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/reference\/stream\/\?focus=bhi$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  expect(await prefs(page)).toBe('theme=dark&lang=en');

  // An unprefixed bookmark or typed address opens in the stored language; an /en/ address is explicit.
  await page.goto('/guides/mock-modes/');
  await expect(page).toHaveURL(/\/en\/guides\/mock-modes\/$/);
  await page.goto('/');
  await expect(page).toHaveURL(/\/en\/$/);

  await langButton(page).click();
  await page.getByRole('menuitemradio', { name: 'Bahasa Indonesia' }).click();
  await expect(page).toHaveURL(/:\d+\/$/);
  expect(await stored(page)).toBe('id');
  await page.getByRole('link', { name: 'Mode mock' }).first().click();
  await expect(page).toHaveURL(/:\d+\/guides\/mock-modes\/$/);
  await page.goto('/en/guides/mock-modes/');
  await expect(page).toHaveURL(/\/en\/guides\/mock-modes\/$/);
  expect(await stored(page)).toBe('en');
  // Shown, not chosen: the cookie still says Indonesian, and it counts before the own copy.
  expect(await prefs(page)).toBe('theme=dark&lang=id');
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
});

test('the language chosen in another app opens an unprefixed address, over the own copy', async ({ page }) => {
  await page.goto('/guides/mock-modes/');
  expect(await stored(page)).toBe('id');
  await setPrefs(page, 'lang=fr');
  await page.goto('/guides/architecture/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await setPrefs(page, 'lang=en');
  await page.goto('/guides/mock-modes/');
  await expect(page).toHaveURL(/\/en\/guides\/mock-modes\/$/);
});

test('picking the language that the page already has is a choice too', async ({ page }) => {
  await setPrefs(page, 'lang=id');
  await page.goto('/en/guides/mock-modes/');
  await langButton(page).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/guides\/mock-modes\/$/);
  expect(await prefs(page)).toBe('lang=en');
});

test('a language chosen on the page for unknown addresses goes into its links at once', async ({ page }) => {
  const brand = page.locator('a[data-web-link]');
  await setPrefs(page, 'lang=en');
  await page.goto('/nothing-here/');
  await expect(page).toHaveURL(/\/en\/nothing-here\/$/);
  await expect(brand).toHaveAttribute('href', /lang=en$/);
  await langButton(page).click();
  await page.getByRole('menuitemradio', { name: 'Bahasa Indonesia' }).click();
  await expect(brand).toHaveAttribute('href', /lang=id$/);
  await page.reload();
  await expect(brand).toHaveAttribute('href', /lang=id$/);
});

test('Back keeps its address, whatever was chosen since', async ({ page }) => {
  await page.goto('/guides/architecture/');
  await langButton(page).click();
  await page.getByRole('menuitemradio', { name: 'English' }).click();
  await expect(page).toHaveURL(/\/en\/guides\/architecture\/$/);
  await page.goBack();
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  await expect(page).toHaveURL(/:\d+\/guides\/architecture\/$/);
});

test('links to the apps carry the last choice, after Back too; an /en/ address hands on English', async ({ page }) => {
  const brand = page.locator('a[data-web-link]');
  for (const [path, shown, chosen] of [
    ['/en/guides/architecture/', 'en', 'id'],
    ['/guides/architecture/', 'id', 'en'],
  ] as const) {
    await page.goto(path);
    await page.goto('/en/');
    // In another app, before Back.
    await setPrefs(page, `lang=${chosen}`);
    await page.goBack();
    await expect(page.locator('html')).toHaveAttribute('lang', shown);
    await expect(brand).toHaveAttribute('href', new RegExp(`lang=${chosen}$`));
  }
  await page.getByRole('link', { name: 'Mode mock' }).first().click();
  await expect(page).toHaveURL(/:\d+\/guides\/mock-modes\/$/);
  await expect(brand).toHaveAttribute('href', /lang=en$/);

  await setPrefs(page, 'lang=id');
  await page.goto('/en/');
  await expect(brand).toHaveAttribute('href', /lang=en$/);
  // A page that the browser kept runs no script again; it only gets this event.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expect(brand).toHaveAttribute('href', /lang=id$/);
});

test('an open page takes over what was chosen in another tab, when it comes to the front', async ({ page }) => {
  const brand = page.locator('a[data-web-link]');
  const focus = () => page.evaluate(() => dispatchEvent(new Event('focus')));
  await setPrefs(page, 'theme=light&lang=id');
  await page.goto('/en/guides/architecture/');
  // Nothing new: an /en/ address stays a choice of its own, also after a choice of the theme on this page.
  await focus();
  await expect(brand).toHaveAttribute('href', /theme=light&lang=en$/);
  await page.evaluate(() => dispatchEvent(new CustomEvent('theme-select', { detail: 'system' })));
  await expect(brand).toHaveAttribute('href', /theme=system&lang=en$/);
  await focus();
  await expect(brand).toHaveAttribute('href', /theme=system&lang=en$/);

  await setPrefs(page, 'theme=dark&lang=id');
  await focus();
  await expect(brand).toHaveAttribute('href', /theme=dark&lang=id$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
});

test('?lang= opens the same page in that locale before first paint, and is stripped', async ({ page }) => {
  await page.goto('/guides/demo-controls/?lang=en&theme=dark&focus=bhi#reset');
  await expect(page).toHaveURL(/\/en\/guides\/demo-controls\/\?focus=bhi#reset$/);
  expect(await stored(page)).toBe('en');
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe('dark');
  expect(await prefs(page)).toBe('theme=dark&lang=en');

  await page.goto('/en/reference/rest-examples/?lang=id');
  await expect(page).toHaveURL(/:\d+\/reference\/rest-examples\/$/);
  await expect(page.locator('html')).toHaveAttribute('lang', 'id');
  expect(await stored(page)).toBe('id');
  expect(await prefs(page)).toBe('theme=dark&lang=id');
});

test('an invalid ?lang= is ignored and the page keeps its locale', async ({ page }) => {
  await page.goto('/en/guides/architecture/?lang=fr');
  await expect(page).toHaveURL(/\/en\/guides\/architecture\/$/);
  expect(await stored(page)).toBe('en');
  expect(await prefs(page)).toBeUndefined();
});

for (const [path, to] of [
  ['/en//evil.example/?lang=id', '//evil.example/'],
  ['/en//?lang=id', '//'],
  ['//evil.example/?lang=id', '//evil.example/'],
] as const) {
  test(`${path} stays on this site and shows a page`, async ({ page, baseURL }) => {
    await page.goto(baseURL + path);
    await expect(page).toHaveURL(baseURL + to);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme-pref', 'system');
  });
}

for (const [by, query, cookie, scheme] of [
  ['parameter', '?lang=en', 'theme=dark&lang=id', 'dark'],
  ['cookie', '', 'lang=en', 'light dark'],
] as const) {
  test(`a redirect by the ${by} never paints the page it leaves`, async ({ page }) => {
    await setPrefs(page, cookie);
    await page.addInitScript(() => {
      if (location.pathname.startsWith('/en/')) return;
      new MutationObserver((_, observer) => {
        observer.disconnect();
        const { visibility, colorScheme } = document.documentElement.style;
        sessionStorage.setItem('left', JSON.stringify([document.body, visibility, colorScheme]));
      }).observe(document, { attributeFilter: ['style'], subtree: true });
    });
    await page.goto(`/guides/architecture/${query}`);
    await expect(page).toHaveURL(/\/en\/guides\/architecture\/$/);
    // Hidden before it had a body, and the empty window has the colour of the theme.
    expect(await page.evaluate(() => sessionStorage.getItem('left'))).toBe(JSON.stringify([null, 'hidden', scheme]));
  });
}

test('the generated reference stays English with an Indonesian note', async ({ page }) => {
  await page.goto('/reference/stream/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Stream, event, dan perintah');
  await expect(page.getByText('dibuat dari kontrak API dan ditampilkan dalam bahasa Inggris')).toBeVisible();
  await expect(page.locator('div[lang="en"]').getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
  await page.goto('/en/reference/stream/');
  await expect(page.getByText('bahasa Inggris')).toHaveCount(0);
  await expect(page.locator('[data-schema-link]').first()).toHaveAttribute('href', /^\/en\/reference\/rest\/#models\//);
});

test('search finds Indonesian guide text on Indonesian pages and English text on English pages', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Pencarian' }).click();
  await page.locator('#starlight__search input').fill('prasyarat');
  await expect(page.locator('#starlight__search a[href^="/guides/getting-started/"]').first()).toBeVisible();
  await expect(page.locator('#starlight__search a[href^="/en/"]')).toHaveCount(0);

  await page.goto('/en/');
  await page.getByRole('button', { name: 'Search' }).click();
  await page.locator('#starlight__search input').fill('prerequisites');
  await expect(page.locator('#starlight__search a[href^="/en/guides/getting-started/"]').first()).toBeVisible();
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('the language menu sits in the menu beside the theme control', async ({ page }) => {
    await page.goto('/en/guides/architecture/');
    await page.getByRole('button', { name: 'Menu' }).click();
    const button = page.locator('.mobile-preferences').getByRole('button', { name: 'Language: English' });
    await button.click();
    await page.getByRole('menuitemradio', { name: 'Bahasa Indonesia' }).click();
    await expect(page).toHaveURL(/:\d+\/guides\/architecture\/$/);
  });
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
  { width: 360, height: 740 },
]) {
  test(`the disclaimer is one line in either language at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    for (const path of ['/guides/getting-started/', '/en/guides/getting-started/']) {
      await page.goto(path);
      await expectDisclaimerOneLine(page);
    }
  });
}
