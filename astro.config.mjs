import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';
import { readSite } from './src/addresses.ts';
import { SIDEBAR } from './src/sidebar.ts';
import { codeTheme } from './src/styles/code-theme.ts';

export default defineConfig({
  site: readSite(),
  server: { port: 4322 },
  integrations: [
    starlight({
      title: { id: 'Simulasi Stasiun 3D — Dokumentasi API', en: '3D Station Simulation — API docs' },
      // Decision 147: Indonesian first at the root (existing URLs keep working), English under /en/.
      defaultLocale: 'root',
      locales: { root: { label: 'Bahasa Indonesia', lang: 'id' }, en: { label: 'English', lang: 'en' } },
      customCss: ['@fontsource-variable/archivo/wdth.css', './src/styles/tokens.css', './src/styles/docs.css'],
      expressiveCode: {
        themes: [codeTheme('dark'), codeTheme('light')],
        minSyntaxHighlightingColorContrast: 4.5,
        defaultProps: { frame: 'none', overridesByLang: { sh: { wrap: true } } },
        styleOverrides: {
          borderColor: 'var(--grid)',
          borderRadius: 'var(--radius-info)',
          focusBorder: 'var(--focus)',
          uiSelectionBackground: 'var(--accent-soft)',
          codeSelectionBackground: 'var(--accent-soft)',
          scrollbarThumbColor: 'var(--border-control)',
          scrollbarThumbHoverColor: 'var(--text-muted)',
          frames: {
            frameBoxShadowCssValue: 'none',
            editorBackground: 'var(--surface)',
            terminalBackground: 'var(--surface)',
            inlineButtonBackground: 'var(--surface-2)',
            inlineButtonBackgroundIdleOpacity: '1',
            inlineButtonBackgroundHoverOrFocusOpacity: '1',
            inlineButtonForeground: 'var(--text)',
            inlineButtonBorder: 'var(--border-control)',
            tooltipSuccessBackground: 'var(--accent)',
            tooltipSuccessForeground: 'var(--on-accent)',
          },
        },
      },
      // Starlight's default "article" makes link inspectors ask for an author and a publish date (decision 398).
      head: [{ tag: 'meta', attrs: { property: 'og:type', content: 'website' } }],
      sidebar: SIDEBAR,
      // Above the default 0.1: the long message pages must not outrank the operation that a reader looks for.
      pagefind: { ranking: { pageLength: 0.5 } },
      components: {
        Banner: './src/components/Banner.astro',
        Header: './src/components/Header.astro',
        LanguageSelect: './src/components/LanguageSelect.astro',
        MarkdownContent: './src/components/MarkdownContent.astro',
        MobileMenuFooter: './src/components/MobileMenuFooter.astro',
        SiteTitle: './src/components/SiteTitle.astro',
        ThemeProvider: './src/components/ThemeProvider.astro',
        ThemeSelect: './src/components/ThemeSelect.astro',
      },
    }),
  ],
});
