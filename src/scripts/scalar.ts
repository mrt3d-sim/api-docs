import { createApiReference } from '@scalar/api-reference';
import '@scalar/api-reference/style.css';
import customCss from '../styles/scalar.css?raw';

const root = document.getElementById('scalar-root');
const spec = document.getElementById('openapi-spec');
const sidebar = document.getElementById('starlight__sidebar');

const currentMode = (): 'dark' | 'light' =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

// The operations live in the site sidebar; Scalar rewrites the hash on scroll and when its request client opens or closes.
const markCurrent = (): void => {
  const hash = decodeURIComponent(location.hash);
  for (const link of sidebar?.querySelectorAll('a[href*="#"]') ?? []) {
    const current = hash !== '' && decodeURIComponent((link as HTMLAnchorElement).hash) === hash;
    if (current === link.hasAttribute('aria-current')) continue;
    if (current) {
      link.setAttribute('aria-current', 'location');
      link.scrollIntoView({ block: 'nearest' });
    } else link.removeAttribute('aria-current');
  }
};

if (root && spec?.textContent) {
  // Scalar hydrates a container that has children; these are only the search entries.
  root.replaceChildren();

  // Scalar renders its own labelled <main> and a page may have one, so Starlight's becomes a plain box.
  const outerMain = root.closest('main');
  const frame = document.createElement('div');
  frame.className = 'scalar-frame';
  frame.append(...(outerMain?.childNodes ?? []));
  outerMain?.replaceWith(frame);

  createApiReference(root, {
    content: JSON.parse(spec.textContent) as Record<string, unknown>,
    customCss,
    layout: 'modern',
    theme: 'none',
    withDefaultFonts: false,
    telemetry: false,
    showDeveloperTools: 'never',
    showSidebar: false,
    hideSearch: true,
    documentDownloadType: 'none',
    hideDarkModeToggle: true,
    forceDarkModeState: currentMode(),
    mcp: { disabled: true },
    agent: { disabled: true },
    defaultOpenAllTags: true,
  });

  // Scalar reads forceDarkModeState once and re-applies it on every OS theme change, so watch its body classes too.
  const modeObserver = new MutationObserver(() => {
    const mode = currentMode();
    document.body.classList.toggle('dark-mode', mode === 'dark');
    document.body.classList.toggle('light-mode', mode === 'light');
  });
  modeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  modeObserver.observe(document.body, { attributes: true, attributeFilter: ['class'] });

  // Starlight's skip link targets its page title, which this page hides.
  const skipLink = document.querySelector<HTMLAnchorElement>('a.sl-skip-link');
  skipLink?.addEventListener('click', (e) => {
    e.preventDefault();
    root.focus({ preventScroll: true });
  });

  // The page scrolls inside root, so it needs the focus for the scroll keys. The first Tab still goes to the skip link.
  if (document.activeElement === document.body) {
    root.focus({ preventScroll: true });
    const untouched = new AbortController();
    const { signal } = untouched;
    root.addEventListener('blur', () => untouched.abort(), { signal });
    root.addEventListener('pointerdown', () => untouched.abort(), { signal });
    root.addEventListener(
      'keydown',
      (e) => {
        if (e.key !== 'Tab' || e.shiftKey || e.target !== root) return;
        e.preventDefault();
        skipLink?.focus();
      },
      { signal },
    );
  }

  markCurrent();
  window.addEventListener('popstate', markCurrent);
  // replaceState and pushState fire no event.
  for (const method of ['replaceState', 'pushState'] as const) {
    const original = history[method].bind(history);
    history[method] = (...args) => {
      original(...args);
      markCurrent();
    };
  }
  sidebar?.addEventListener('click', (e) => {
    const onThisPage = (e.target as Element).closest('a[href*="#"]');
    if (onThisPage && sidebar.matches(':popover-open')) sidebar.hidePopover();
  });
}
