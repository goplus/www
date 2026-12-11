import { expect, it } from 'vitest';
import { highlightRunnableXGo } from '../lib/runnable-xgo-highlight';

it.each([
  ['standalone', ''],
  ['before a named Playground file', '-- helper.go --\npackage main\n'],
])('highlights an edited XGo example %s without changing its text', (_, suffix) => {
  const source = 'func greet(name string) {\n\techo "Hello", name\n}\n\ngreet "Ada"\n' + suffix;
  const tokens = highlightRunnableXGo(source);
  expect(tokens.map(({ content }) => content).join('')).toBe(source);
  expect(tokens).toContainEqual({ content: 'func', color: 'token-keyword' });
  expect(tokens.some(({ content, color }) => content.startsWith('greet') && color === 'token-function')).toBe(true);
  expect(tokens).toContainEqual({ content: '"Hello"', color: 'token-string-expression' });
});

it('preserves Playground file markers and resets highlighting between files', () => {
  const source = '-- old.go --\n/* unfinished comment\n-- main.xgo --\nfunc greet() {}';
  const tokens = highlightRunnableXGo(source);
  expect(tokens.map(({ content }) => content).join('')).toBe(source);
  expect(tokens).toContainEqual({ content: '-- main.xgo --', color: undefined });
  expect(tokens).toContainEqual({ content: 'func', color: 'token-keyword' });
});

it('highlights read-only Go comparisons and preserves file markers inside raw strings', () => {
  const source = 'package main\nconst label = `\n-- main.xgo --\n`\n';
  const tokens = highlightRunnableXGo(source, 'go');
  expect(tokens.map(({ content }) => content).join('')).toBe(source);
  expect(tokens).toContainEqual({ content: 'package', color: 'token-keyword' });
  expect(tokens.some(({ content, color }) => content.includes('-- main.xgo --') && color?.startsWith('token-string'))).toBe(true);
});
