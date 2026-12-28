import { expect, test } from 'vitest';

test('fails on purpose, to see that a red check holds back the merge', () => {
  expect(1).toBe(2);
});
