import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SYNTAX, readTokens } from '../src/styles/code-theme.ts';

const luminance = (hex: string): number => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const docs = readFileSync('src/styles/docs.css', 'utf8');
const scalar = readFileSync('src/styles/scalar.css', 'utf8');
const mapped = (css: string, name: string): string => {
  const token = new RegExp(`${name}:\\s*var\\(--([\\w-]+)\\)`).exec(css)?.[1];
  if (!token) throw new Error(`${name} is not mapped to a token`);
  return token;
};

const sl = (name: string) => mapped(docs, `--sl-color-${name}`);
const sc = (name: string) => mapped(scalar, `--scalar-${name}`);

const pairs: [string, string, string][] = [
  ...['bg', 'bg-nav', 'bg-sidebar', 'bg-inline-code'].flatMap((ground): [string, string, string][] => [
    [`text on ${ground}`, sl('text'), sl(ground)],
    [`muted on ${ground}`, sl('gray-3'), sl(ground)],
  ]),
  ['link', sl('text-accent'), sl('bg')],
  ['inverted text', sl('text-invert'), sl('bg-accent')],
  ...(['blue', 'purple', 'orange', 'red', 'green'] as const).flatMap((hue): [string, string, string][] => [
    [`${hue} aside title`, sl(`${hue}-high`), sl(`${hue}-low`)],
    [`${hue} aside text`, sl('white'), sl(`${hue}-low`)],
  ]),
  ...['note', 'success', 'danger'].map((v): [string, string, string] => [
    `${v} method badge`,
    mapped(docs, `--sl-badge-${v}-text`),
    mapped(docs, `--sl-badge-${v}-bg`),
  ]),
  ...Object.entries(SYNTAX).map(([role, token]): [string, string, string] => [`code ${role}`, token, 'surface']),
  ...['background-1', 'background-2', 'background-3'].flatMap((ground) =>
    ['color-1', 'color-2', 'color-3', 'color-green', 'color-red', 'color-blue', 'color-orange', 'color-accent'].map(
      (color): [string, string, string] => [`Scalar ${color} on ${ground}`, sc(color), sc(ground)],
    ),
  ),
  ...['property', 'string', 'number', 'keyword', 'punctuation', 'comment'].map((role): [string, string, string] => [
    `Scalar code ${role}`,
    sc(`code-${role}`),
    sc('background-2'),
  ]),
  ['Scalar button', sc('button-1-color'), sc('button-1')],
  ['disclaimer', 'disclaimer-text', 'disclaimer-bg'],
];

describe.each(['light', 'dark'] as const)('mapped pairs in %s', (theme) => {
  const tokens = readTokens(theme);
  it.each(pairs)('%s is at least 4.5:1', (_, fg, bg) => {
    expect(contrast(tokens[fg]!, tokens[bg]!)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('tokens.css is the only source of values', () => {
  const sources = ['astro.config.mjs', ...readdirSync('src', { recursive: true, encoding: 'utf8' }).map((f) => join('src', f))].filter(
    (f) => /\.(astro|css|ts|mjs|mdx?)$/.test(f) && f !== 'src/styles/tokens.css',
  );
  const tokenNames = new Set([...readFileSync('src/styles/tokens.css', 'utf8').matchAll(/(--[\w-]+):/g)].map((m) => m[1]!));

  it.each(sources)('%s has no hex colour and redefines no token', (file) => {
    const text = readFileSync(file, 'utf8');
    expect(text.match(/#[0-9a-f]{3,8}\b(?=[;,'")\s])/gi) ?? []).toEqual([]);
    const defined = [...text.matchAll(/(?:^|[{;\s])(--[\w-]+)\s*:/g)].map((m) => m[1]!);
    expect(defined.filter((name) => tokenNames.has(name))).toEqual([]);
  });
});
