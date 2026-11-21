import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'http://localhost:4322',
  server: { port: 4322 },
  integrations: [
    starlight({
      title: '3D Station Simulation — API docs',
      customCss: [
        '@fontsource/barlow/500.css',
        '@fontsource/barlow/600.css',
        '@fontsource-variable/public-sans/index.css',
        './src/styles/tokens.css',
      ],
      sidebar: [
        {
          label: 'Guides',
          items: [
            { label: 'Getting started', link: '/guides/getting-started/' },
            { label: 'Architecture', link: '/guides/architecture/' },
            { label: 'Mock modes', link: '/guides/mock-modes/' },
            { label: 'Demo controls', link: '/guides/demo-controls/' },
          ],
        },
        {
          label: 'Reference',
          items: [
            { label: 'REST API reference', link: '/reference/rest/' },
            { label: 'REST examples', link: '/reference/rest-examples/' },
            { label: 'Stream, events and commands', link: '/reference/stream/' },
          ],
        },
      ],
      components: { Banner: './src/components/Banner.astro' },
    }),
  ],
});
