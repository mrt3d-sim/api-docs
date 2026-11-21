import { createApiReference } from '@scalar/api-reference';
import '@scalar/api-reference/style.css';

const root = document.getElementById('scalar-root');
const spec = document.getElementById('openapi-spec');

const currentMode = (): 'dark' | 'light' =>
  document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';

if (root && spec?.textContent) {
  const content = JSON.parse(spec.textContent) as Record<string, unknown>;
  const config = () => ({
    content,
    layout: 'modern' as const,
    theme: 'none' as const,
    withDefaultFonts: false,
    telemetry: false,
    showDeveloperTools: 'never' as const,
    hideClientButton: false,
    hideDarkModeToggle: true,
    forceDarkModeState: currentMode(),
    mcp: { disabled: true },
    agent: { disabled: true },
    defaultOpenAllTags: true,
  });
  const mount = () => createApiReference(root, config());
  let app = mount();
  let mode = currentMode();

  // Scalar reads forceDarkModeState once at mount, so a theme change remounts it.
  new MutationObserver(() => {
    if (currentMode() === mode) return;
    mode = currentMode();
    app.destroy();
    root.replaceChildren();
    app = mount();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
}
