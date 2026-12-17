import { createApiReference } from '@scalar/api-reference';
import '@scalar/api-reference/style.css';
import customCss from '../styles/scalar.css?raw';

const root = document.getElementById('scalar-root');
const spec = document.getElementById('openapi-spec');
const sidebar = document.getElementById('starlight__sidebar');

const currentMode = (): 'dark' | 'light' =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

// The operations live in the site sidebar; Scalar rewrites location.hash while it scrolls.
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

  markCurrent();
  window.addEventListener('popstate', markCurrent);
  root.addEventListener('scroll', () => requestAnimationFrame(markCurrent), { capture: true, passive: true });
  sidebar?.addEventListener('click', (e) => {
    const onThisPage = (e.target as Element).closest('a[href*="#"]');
    if (onThisPage && sidebar.matches(':popover-open')) sidebar.hidePopover();
  });
}
