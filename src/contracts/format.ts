import type { Example } from './model.ts';

export const esc = (t: string): string =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const capitalize = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

/** Escaped contract text with `code` spans rendered. */
export const md = (t: unknown): string =>
  esc(String(t ?? '')).replace(/`([^`]+)`/g, '<code>$1</code>');

export const exampleLabel = (e: Pick<Example, 'name' | 'summary'>): string =>
  e.summary ? `${e.name} — ${e.summary}` : e.name;
