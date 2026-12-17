import { readFileSync } from 'node:fs';

export type ThemeName = 'light' | 'dark';

/** Hex values of one theme block in tokens.css; the code highlighter needs real colours, not var(). */
export const readTokens = (theme: ThemeName): Record<string, string> => {
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const block = css.split(`:root[data-theme="${theme}"] {`)[1]?.split('\n}')[0];
  if (!block) throw new Error(`tokens.css has no ${theme} block`);
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9A-F]{6})/gi)].map((m) => [m[1]!, m[2]!]));
};

/** Syntax roles → token names; src/styles/scalar.css uses the same roles for the Scalar code blocks. */
export const SYNTAX = {
  text: 'text',
  key: 'accent',
  string: 'info-text',
  literal: 'warn-text',
  quiet: 'text-muted',
} as const;

export const codeTheme = (theme: ThemeName) => {
  const t = readTokens(theme);
  const rule = (role: keyof typeof SYNTAX, scope: string[]) => ({
    scope,
    settings: { foreground: t[SYNTAX[role]]! },
  });
  return {
    name: `grafik-${theme}`,
    type: theme,
    colors: { 'editor.background': t.surface!, 'editor.foreground': t.text! },
    settings: [
      { settings: { foreground: t.text!, background: t.surface! } },
      rule('quiet', ['comment', 'punctuation', 'meta.brace', 'keyword.operator']),
      rule('string', ['string', 'punctuation.definition.string']),
      rule('literal', ['constant.numeric', 'constant.language', 'variable']),
      rule('key', [
        'support.type.property-name',
        'punctuation.support.type.property-name',
        'entity.name.function',
        'entity.name.command',
        'support.function',
        'keyword.control',
        'storage.type',
      ]),
      rule('text', ['constant.other.option', 'string.unquoted.argument', 'punctuation.definition.constant.option']),
    ],
  };
};
