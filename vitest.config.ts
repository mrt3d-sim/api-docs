import { defineConfig } from 'vitest/config';

export const config = defineConfig({
  test: { include: ['src/**/*.test.ts'], exclude: ['e2e/**', 'node_modules/**', 'dist/**'] },
});

export default config;
