import { expect, test, type Page } from '@playwright/test';
import { readTokens, type ThemeName } from '../src/styles/code-theme.ts';
import { open, prefs, routes, setPrefs } from './helpers.ts';

const rgb = (hex: string) => `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const ground = { light: rgb(readTokens('light').page!), dark: rgb(readTokens('dark').page!) };
const surface = { light: rgb(readTokens('light').surface!), dark: rgb(readTokens('dark').surface!) };

const LABELS = { light: 'Light', dark: 'Dark', system: 'Match system' } as const;
type Pref = keyof typeof LABELS;

const themeButton = (page: Page) => page.getByRole('button', { name: /^Theme:/ });

async function choose(page: Page, pref: Pref): Promise<void> {
  await themeButton(page).click();
  await page.getByRole('menuitemradio', { name: LABELS[pref], exact: true }).click();
}

async function expectPref(page: Page, pref: Pref): Promise<void> {
  await expect(themeButton(page)).toHaveAccessibleName(`Theme: ${LABELS[pref]}`);
  await expect(page.locator('html')).toHaveAttribute('data-theme-pref', pref);
}

async function expectTheme(page: Page, theme: ThemeName): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
  await expect(page.locator('body')).toHaveCSS('background-color', ground[theme]);
}

async function expectScalarTheme(page: Page, theme: ThemeName): Promise<void> {
  await expectTheme(page, theme);
  await expect(page.locator('body')).toHaveClass(new RegExp(`${theme}-mode`));
  await expect(page.locator('#scalar-root .scalar-app')).toHaveCSS('background-color', ground[theme]);
  await expect(page.locator('#scalar-root .request-card .request-editor-section').first()).toHaveCSS(
    'background-color',
    surface[theme],
  );
}

for (const path of routes()) {
  test(`one theme control and one search on ${path}`, async ({ page }) => {
    const en = path.startsWith('/en/');
    await open(page, path);
    const button = page.getByRole('button', { name: en ? /^Theme:/ : /^Tema:/ });
    await expect(button).toHaveCount(1);
    await button.click();
    await expect(page.getByRole('menuitemradio')).toHaveText(en ? ['Light', 'Dark', 'Match system'] : ['Terang', 'Gelap', 'Ikuti sistem']);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /dark mode|light mode|toggle/i })).toHaveCount(0);
    await expect(page.getByRole('button', { name: en ? /search/i : /pencarian/i })).toHaveCount(1);
    await page.keyboard.press('ControlOrMeta+k');
    await expect(page.getByRole('dialog')).toHaveCount(1);
  });
}

test('the menu shows the sun, moon and monitor icons of the other apps', async ({ page }) => {
  await page.goto('/en/');
  await themeButton(page).click();
  const icons = page.getByRole('menuitemradio').locator('svg:first-child');
  await expect(icons.nth(0).locator('circle[r="4"]')).toHaveCount(1);
  await expect(icons.nth(1).locator('path')).toHaveAttribute('d', /^M20\.985 12\.486/);
  await expect(icons.nth(2).locator('rect[width="20"][height="14"]')).toHaveCount(1);
});

test('the menu works from the keyboard', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/en/');
  await themeButton(page).focus();
  await page.keyboard.press('Enter');
  await expect(themeButton(page)).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('menuitemradio', { name: 'Match system' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Light' })).toBeFocused();
  await page.keyboard.press('End');
  await expect(page.getByRole('menuitemradio', { name: 'Match system' })).toBeFocused();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('Enter');
  await expect(themeButton(page)).toBeFocused();
  await expect(page.getByRole('menu')).toBeHidden();
  await expectPref(page, 'dark');
  await expectTheme(page, 'dark');

  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toBeFocused();
  await expect(page.getByRole('menuitemradio', { name: 'Dark' })).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Home');
  await page.keyboard.press(' ');
  await expectPref(page, 'light');

  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('menu')).toBeHidden();
  await expect(themeButton(page)).toBeFocused();
  await expectPref(page, 'light');

  await page.keyboard.press('Enter');
  await page.mouse.click(5, 300);
  await expect(page.getByRole('menu')).toBeHidden();
});

test('the choice persists as light | dark | system across pages', async ({ page }) => {
  const stored = () => page.evaluate(() => localStorage.getItem('theme'));
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/en/');
  await expectPref(page, 'system');
  await choose(page, 'dark');
  expect(await stored()).toBe('dark');
  expect(await prefs(page)).toBe('theme=dark');
  await expectTheme(page, 'dark');

  await page.goto('/en/guides/architecture/');
  await expectPref(page, 'dark');
  await expectTheme(page, 'dark');

  await choose(page, 'system');
  expect(await stored()).toBe('system');
  await expectTheme(page, 'light');

  await choose(page, 'light');
  expect(await stored()).toBe('light');
  await page.goBack();
  await expectPref(page, 'light');
  await expectTheme(page, 'light');
});

test('?theme= and ?lang= win over the cookie, are stored and stripped; other parameters and the hash stay', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await setPrefs(page, 'theme=light&lang=id');
  await page.goto('/en/guides/architecture/?theme=dark&focus=bhi&lang=en#overview');
  await expect(page).toHaveURL(/\/guides\/architecture\/\?focus=bhi#overview$/);
  expect(await prefs(page)).toBe('theme=dark&lang=en');
  expect(await page.evaluate(() => [localStorage.getItem('theme'), localStorage.getItem('lang')])).toEqual(['dark', 'en']);
  await expectPref(page, 'dark');
  await expectTheme(page, 'dark');
});

test('without cookies and storage, a link hands both values to the page in the other language', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => {
    Object.defineProperty(document, 'cookie', { get: () => '', set: () => {} });
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('', 'SecurityError');
      },
    });
  });
  await page.goto('/guides/architecture/?theme=dark&lang=en');
  await expect(page).toHaveURL(/\/en\/guides\/architecture\/$/);
  await expectPref(page, 'dark');
  await expectTheme(page, 'dark');
  await expect(page.locator('a[data-web-link]')).toHaveAttribute('href', /\?theme=dark&lang=en$/);
});

test('invalid ?theme= and ?lang= are ignored and stripped', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/en/?theme=purple&lang=fr');
  await expect(page).toHaveURL(/\/en\/$/);
  expect(await prefs(page)).toBeUndefined();
  expect(await page.evaluate(() => [localStorage.getItem('theme'), localStorage.getItem('lang')])).toEqual([null, 'en']);
  await expectPref(page, 'system');
  await expectTheme(page, 'dark');
});

test('a page that is only shown writes no cookie, whatever its own copy says', async ({ page }) => {
  await page.goto('/en/');
  await page.evaluate(() => localStorage.setItem('theme', 'dark'));
  await page.goto('/guides/architecture/');
  await expect(page).toHaveURL(/\/en\/guides\/architecture\/$/);
  await expectPref(page, 'dark');
  expect(await prefs(page)).toBeUndefined();
});

test('Back from another app shows the theme chosen there', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/en/');
  await expectTheme(page, 'light');
  await setPrefs(page, 'theme=dark');
  // A page that the browser kept runs no script again; it only gets this event.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true })));
  await expectPref(page, 'dark');
  await expectTheme(page, 'dark');
});

test('another open tab of the site follows a choice', async ({ page, context }) => {
  await setPrefs(page, 'theme=light');
  await page.goto('/en/');
  const other = await context.newPage();
  await other.goto('/en/guides/architecture/');
  await expectPref(other, 'light');
  await choose(page, 'dark');
  await expectPref(other, 'dark');
  await expectTheme(other, 'dark');
});

test('hosted, the cookie belongs to the base domain, for a year and only over https', async ({ page, baseURL }) => {
  // The page without its files is enough: the script in its head writes the cookie.
  await page.route('https://docs.sim.example.test/**', async (route) => {
    if (route.request().resourceType() !== 'document') return route.abort();
    await route.fulfill({ response: await route.fetch({ url: `${baseURL}/en/` }) });
  });
  await page.goto('https://docs.sim.example.test/en/?theme=dark&lang=en');
  const cookies = await page.context().cookies();
  expect(cookies).toEqual([
    expect.objectContaining({ name: 'mrt3d_prefs', value: 'theme=dark&lang=en', domain: '.sim.example.test', path: '/', sameSite: 'Lax', secure: true, httpOnly: false }),
  ]);
  expect((cookies[0]!.expires - Date.now() / 1000) / 86_400).toBeCloseTo(365, 1);
});

test.describe('cross-fade', () => {
  const watch = (page: Page) =>
    page.addInitScript(() => {
      const w = window as unknown as { fades: Promise<number[]>[] };
      w.fades = [];
      const start = document.startViewTransition.bind(document);
      document.startViewTransition = (update) => {
        const t = start(update);
        w.fades.push(
          t.ready.then(() =>
            document
              .getAnimations()
              .filter((a) => (a.effect as KeyframeEffect).pseudoElement?.startsWith('::view-transition'))
              .map((a) => Number(a.effect!.getComputedTiming().duration)),
          ),
        );
        return t;
      };
    });
  const fades = (page: Page) => page.evaluate(() => Promise.all((window as unknown as { fades: Promise<number[]>[] }).fades));

  test('a theme change fades over 200 ms, Scalar included; none on first paint', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
    await watch(page);
    await open(page, '/en/reference/rest/#tag/control/POST/api/v1/control/speed');
    expect(await fades(page)).toEqual([]);
    await choose(page, 'dark');
    const [durations] = await fades(page);
    expect(durations!.length).toBeGreaterThan(0);
    expect(new Set(durations)).toEqual(new Set([200]));
    await expectScalarTheme(page, 'dark');
  });

  test('no fade under reduced motion', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await watch(page);
    await page.goto('/en/');
    await choose(page, 'dark');
    await expectTheme(page, 'dark');
    expect(await fades(page)).toEqual([]);
  });
});

test('Scalar follows the control and the system theme without remounting', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await open(page, '/en/reference/rest/#tag/control/POST/api/v1/control/speed');
  await expectScalarTheme(page, 'dark');
  await page.locator('#scalar-root .scalar-app').evaluate((el) => el.setAttribute('data-kept', ''));

  await page.emulateMedia({ colorScheme: 'light' });
  await expectScalarTheme(page, 'light');
  await choose(page, 'dark');
  await expectScalarTheme(page, 'dark');
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.emulateMedia({ colorScheme: 'light' });
  await expectScalarTheme(page, 'dark');
  await expect(page.locator('#scalar-root [data-kept]')).toHaveCount(1);
});

for (const [cookie, stored, system, pref] of [
  [null, 'dark', 'light', 'dark'],
  [null, 'light', 'dark', 'light'],
  [null, 'system', 'dark', 'system'],
  [null, null, 'light', 'system'],
  ['theme=dark&lang=en', 'light', 'light', 'dark'],
  ['lang=id&theme=system', 'light', 'dark', 'system'],
  // `sim` is known to the viewer only.
  ['theme=sim', 'dark', 'light', 'dark'],
  ['%&theme', null, 'dark', 'system'],
] as const) {
  test(`no flash: cookie ${cookie}, stored ${stored}, system ${system}`, async ({ page }) => {
    const expected = pref === 'system' ? system : pref;
    if (cookie) await setPrefs(page, cookie);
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
    await page.goto('/en/reference/rest/');
    expect(await page.evaluate(() => (window as unknown as { atBody?: string }).atBody)).toBe(expected);
    await expectTheme(page, expected);
    await expectPref(page, pref);
    await expect(themeButton(page).locator(`.theme-icon-${pref}`)).toBeVisible();
    // The own copy takes over what the cookie says.
    expect((await page.evaluate(() => localStorage.getItem('theme'))) ?? 'system').toBe(pref);
  });
}

test.describe('at 390x844', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  for (const path of ['/en/', '/en/reference/rest/']) {
    test(`the theme control is in the menu on ${path}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: 'light' });
      await open(page, path);
      await page.getByRole('button', { name: 'Menu' }).click();
      await expect(themeButton(page)).toHaveCount(1);
      await themeButton(page).click();
      await page.keyboard.press('Escape');
      await expect(page.getByRole('menu')).toBeHidden();
      await expect(themeButton(page)).toBeFocused();
      await choose(page, 'dark');
      await expectTheme(page, 'dark');
      await expect(page.locator('#starlight__sidebar')).toBeVisible();
    });
  }
});
