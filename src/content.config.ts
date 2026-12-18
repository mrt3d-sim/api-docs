import { defineCollection } from 'astro:content';
import { docsLoader, i18nLoader } from '@astrojs/starlight/loaders';
import { docsSchema, i18nSchema } from '@astrojs/starlight/schema';

export const collections = {
  docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
  // Fills Starlight's Indonesian strings that it leaves in English; the site's own strings are in src/i18n.ts.
  i18n: defineCollection({ loader: i18nLoader(), schema: i18nSchema() }),
};
