import type { Example } from './model.ts';

export const esc = (t: string): string =>
  t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const capitalize = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);

const CODE = '(?:(?:API|ASSET|DASH|DOCS|NFR|PLAT|SIM|VIEW|WEB)-\\d+|ADR \\d+|decision \\d+)';
export const INTERNAL_CODE = new RegExp(`\\b(?:${CODE}|PRD)\\b`);
const CITATION = new RegExp(`\\s*\\(${CODE}(?:,\\s+${CODE})*\\)|,\\s+${CODE}| per PRD Conventions`, 'g');

/** Copy of a contract without its requirement and decision codes, which mean nothing to a reader of the docs. */
export const stripCodes = <T>(doc: T): T =>
  JSON.parse(JSON.stringify(doc), (_, v: unknown) => (typeof v === 'string' ? v.replace(CITATION, '') : v)) as T;

/** Escaped contract text with `code` spans rendered. */
export const md = (t: unknown): string =>
  esc(String(t ?? '')).replace(/`([^`]+)`/g, '<code>$1</code>');

export const exampleLabel = (e: Pick<Example, 'name' | 'summary'>): string =>
  e.summary ? `${e.name} — ${e.summary}` : e.name;
