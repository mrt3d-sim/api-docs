import { createApiReference } from '@scalar/api-reference';
import '@scalar/api-reference/style.css';

const root = document.getElementById('scalar-root');
const spec = document.getElementById('openapi-spec');

if (root && spec?.textContent) {
  createApiReference(root, {
    content: JSON.parse(spec.textContent) as Record<string, unknown>,
    layout: 'modern',
    theme: 'none',
    withDefaultFonts: false,
    telemetry: false,
    showDeveloperTools: 'never',
    hideClientButton: false,
    mcp: { disabled: true },
    agent: { disabled: true },
    defaultOpenAllTags: true,
    customCss: '',
  });
}
