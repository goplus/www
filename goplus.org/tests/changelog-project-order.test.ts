import { expect, it, vi } from 'vitest';
import { ecosystemRepositories, rankedRepositories, repositoryKey } from '@/lib/ecosystem-changelog';

vi.mock('@/content/release-snapshot.json', () => ({
  default: {
    'goplus/mcp': [{ date: '2025-12-31T23:59:59Z' }],
    'goplus/yap': [{ date: '2026-11-15T00:00:00Z' }],
    'goplus/cobra': [{ date: '2026-10-01T00:00:00Z' }],
    'goplus/vscode-xgo': [{ date: '2026-11-15T00:00:00Z' }],
    'goplus/gogen': [{ date: '2026-07-08T00:00:00Z' }, { date: '2026-01-01T00:00:00Z' }],
    'goplus/dql': [{ date: '2026-12-08T00:00:00Z' }, { date: '2027-01-01T00:00:00Z' }],
  },
}));

it('keeps the five featured projects first and ranks the rest by frequency and recency', () => {
  const ranked = rankedRepositories(new Date('2026-12-07T10:00:00Z'));

  expect(ranked.slice(0, 5).map(repositoryKey)).toEqual([
    'goplus/xgo', 'xgo-dev/llgo', 'goplus/ixgo', 'goplus/spx', 'goplus/builder',
  ]);
  expect(ranked.slice(5, 12).map(repositoryKey)).toEqual([
    'goplus/gogen', 'goplus/yap', 'goplus/vscode-xgo', 'goplus/cobra',
    'goplus/mcp', 'goplus/dql', 'goplus/llpyg',
  ]);
  expect(new Set(ranked)).toEqual(new Set(ecosystemRepositories));
});

it('counts releases from the new UTC year at midnight', () => {
  const ranked = rankedRepositories(new Date('2027-01-01T00:00:00Z'));

  expect(repositoryKey(ranked[5])).toBe('goplus/dql');
  expect(ranked.slice(6)).toEqual(ecosystemRepositories.slice(5).filter((repository) =>
    repositoryKey(repository) !== 'goplus/dql'));
});
