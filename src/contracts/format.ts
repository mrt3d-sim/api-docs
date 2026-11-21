import type { Example } from './model.ts';

export const esc = (t: string): string =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const exampleLabel = (e: Pick<Example, 'name' | 'summary'>): string =>
  e.summary ? `${e.name} — ${e.summary}` : e.name;
