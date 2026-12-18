/**
 * Menu button with menuitemradio items (WAI-ARIA menu button, as in dashboard and viewer): Enter, Space or ArrowDown
 * open on the checked item; arrows, Home and End move; Enter, Space or a click choose; Escape closes and returns focus;
 * Tab, a press outside or focus leaving closes. The choice goes to ThemeProvider as a `theme-select` event.
 */
export function bindThemeMenu(root: HTMLElement): void {
  const button = root.querySelector('button')!;
  const list = root.querySelector<HTMLElement>('[role=menu]')!;
  const items = [...list.querySelectorAll<HTMLElement>('[role=menuitemradio]')];

  const isOpen = (): boolean => !list.hidden;
  const close = (focusButton: boolean): void => {
    if (!isOpen()) return;
    list.hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (focusButton) button.focus();
  };
  const open = (): void => {
    list.hidden = false;
    button.setAttribute('aria-expanded', 'true');
    (items.find((it) => it.getAttribute('aria-checked') === 'true') ?? items[0])?.focus();
  };
  const choose = (item: HTMLElement): void => {
    close(true);
    dispatchEvent(new CustomEvent('theme-select', { detail: item.dataset['value'] }));
  };

  button.addEventListener('click', () => (isOpen() ? close(false) : open()));
  button.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowDown' || isOpen()) return;
    e.preventDefault();
    open();
  });
  list.addEventListener('click', (e) => {
    const item = (e.target as Element).closest<HTMLElement>('[role=menuitemradio]');
    if (item) choose(item);
  });
  list.addEventListener('keydown', (e) => {
    const i = items.indexOf(document.activeElement as HTMLElement);
    const n = items.length;
    const to = { ArrowDown: (i + 1) % n, ArrowUp: (i - 1 + n) % n, Home: 0, End: n - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      items[to]?.focus();
    } else if ((e.key === 'Enter' || e.key === ' ') && i >= 0) {
      e.preventDefault();
      choose(items[i]!);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close(true);
    } else if (e.key === 'Tab') close(false);
  });
  const outside = (e: Event): void => {
    if (!root.contains(e.target as Node)) close(false);
  };
  document.addEventListener('pointerdown', outside);
  document.addEventListener('focusin', outside);
}
