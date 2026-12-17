import { expect, test, type Page } from '@playwright/test';
import { readTokens, type ThemeName } from '../src/styles/code-theme.ts';
import { open, routes } from './helpers.ts';

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const bg = { light: rgb(readTokens('light').bg!), dark: rgb(readTokens('dark').bg!) };
const surface = { light: rgb(readTokens('light').surface!), dark: rgb(readTokens('dark').surface!) };

const themeSelect = (page: Page) => page.getByRole('combobox', { name: 'Theme' });

async function expectTheme(page: Page, theme: ThemeName): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expect(page.locator('body')).toHaveCSS('background-color', bg[theme]);
}

async function expectScalarTheme(page: Page, theme: ThemeName): Promise<void> {
  await expectTheme(page, theme);
  await expect(page.locator('body')).toHaveClass(new RegExp(`${theme}-mode`));
  await expect(page.locator('#scalar-root .scalar-app')).toHaveCSS('background-color', bg[theme]);
  await expect(page.locator('#scalar-root .request-card .request-editor-section').first()).toHaveCSS(
    'background-color',
    surface[theme],
  );
}

for (const path of routes()) {
  test(`one theme control and one search on ${path}`, async ({ page }) => {
    await open(page, path);
    await expect(themeSelect(page)).toHaveCount(1);
    await expect(themeSelect(page).locator('option')).toHaveText(['Light', 'Dark', 'Match system']);
    await expect(page.getByRole('button', { name: /dark mode|light mode|toggle/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /search/i })).toHaveCount(1);
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog')).toHaveCount(1);
  });
}

test('the choice persists as light | dark | system across pages', async ({ page }) => {
  const stored = () => page.evaluate(() => localStorage.getItem('theme'));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await expect(themeSelect(page)).toHaveValue('system');
  await themeSelect(page).selectOption('Dark');
  expect(await stored()).toBe('dark');
  await expectTheme(page, 'dark');

  await page.goto('/guides/architecture/');
  await expect(themeSelect(page)).toHaveValue('dark');
  await expectTheme(page, 'dark');

  await themeSelect(page).selectOption('Match system');
  expect(await stored()).toBe('system');
  await expectTheme(page, 'light');

  await themeSelect(page).selectOption('Light');
  expect(await stored()).toBe('light');
  await page.goBack();
  await expect(themeSelect(page)).toHaveValue('light');
  await expectTheme(page, 'light');
});

test('Scalar follows the control and the system theme without remounting', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, '/reference/rest/#tag/control/POST/api/v1/control/speed');
  await expectScalarTheme(page, 'dark');
  await page.locator('#scalar-root .scalar-app').evaluate((el) => el.setAttribute('data-kept', ''));

  await page.emulateMedia({ colorScheme: 'light' });
  await expectScalarTheme(page, 'light');
  await themeSelect(page).selectOption('Dark');
  await expectScalarTheme(page, 'dark');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await expectScalarTheme(page, 'dark');
  await expect(page.locator('#scalar-root [data-kept]')).toHaveCount(1);
});

for (const [stored, system, expected] of [
  ['dark', 'light', 'dark'],
  ['light', 'dark', 'light'],
  ['system', 'dark', 'dark'],
  [null, 'light', 'light'],
] as const) {
  test(`no flash: stored ${stored}, system ${system}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: system });
    // Without any external script, only the inline head script can set the theme.
    await page.route('**/*.js', (route) => route.abort());
    await page.addInitScript((value) => {
      if (value) localStorage.setItem('theme', value);
      new MutationObserver((_, observer) => {
        if (!document.body) return;
        observer.disconnect();
        (window as unknown as { atBody?: string }).atBody = document.documentElement.dataset.theme;
      }).observe(document, { childList: true, subtree: true });
    }, stored);
    await page.goto('/reference/rest/');
    expect(await page.evaluate(() => (window as unknown as { atBody?: string }).atBody)).toBe(expected);
    await expectTheme(page, expected);
    await expect(themeSelect(page)).toHaveValue(stored ?? 'system');
  });
}

test.describe('at 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of ['/', '/reference/rest/']) {
    test(`the theme control is in the menu on ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await open(page, path);
      await page.getByRole('button', { name: 'Menu' }).click();
      await expect(themeSelect(page)).toHaveCount(1);
      await themeSelect(page).selectOption('Dark');
      await expectTheme(page, 'dark');
    });
  }
});
