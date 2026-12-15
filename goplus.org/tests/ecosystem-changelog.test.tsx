import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Page, { generateMetadata } from '@/app/[lang]/(home)/changelog/[[...page]]/page';
import { GET as getReleaseMarkdown } from '@/app/api/release-markdown/[lang]/[page]/route';
import { EcosystemChangelogPage } from '@/components/ecosystem-changelog-page';
import * as releases from '@/lib/ecosystem-changelog';

vi.mock('@/content/release-snapshot.json', () => ({
  default: {
    'goplus/xgo': [{
      id: 'v0.9.0',
      title: 'v0.9.0',
      date: '2025-01-01T00:00:00Z',
      url: 'https://github.com/goplus/xgo/releases/tag/v0.9.0',
    }],
  },
}));

const xgo = 'goplus/xgo';
const llgo = 'xgo-dev/llgo';
const githubApi = 'https://api.github.com';

function releasesUrl(repository: string) {
  return `https://github.com/${repository}/releases`;
}

function release(repository: string, version: number, prerelease = false) {
  return {
    tag_name: `v1.0.${version}`,
    name: `Release ${version}`,
    body: '',
    published_at: new Date(Date.UTC(2026, 0, version)).toISOString(),
    html_url: `${releasesUrl(repository)}/tag/v1.0.${version}`,
    draft: false,
    prerelease,
  };
}

function denied() {
  return Response.json({ message: 'API rate limit exceeded' }, { status: 403 });
}

function serveReleases(respond: (repository: string, page: number) => Response) {
  const requests = vi.fn((repository: string, page: number) => respond(repository, page));
  vi.stubGlobal('fetch', async (input: string | URL | Request) => {
    const url = new URL(input instanceof Request ? input.url : input);
    const repository = url.pathname.match(/^\/repos\/([^/]+\/[^/]+)\/releases$/)?.[1];
    if (url.origin !== githubApi || !repository) throw new Error(`Unexpected request: ${url}`);
    return requests(repository, Number(url.searchParams.get('page')));
  });
  return requests;
}

async function renderChangelog(
  lang: 'en' | 'zh-CN',
  page: string[] = [],
  project?: string | string[],
) {
  const route = await Page({
    params: Promise.resolve({ lang, page }),
    searchParams: Promise.resolve({ project }),
  });
  const stream = await renderToReadableStream(await EcosystemChangelogPage(route.props));
  await stream.allReady;
  return new Response(stream).text();
}

function projectDirectory(html: string, label: string) {
  const directory = [...html.matchAll(/<nav\b([^>]*)>([\s\S]*?)<\/nav>/g)]
    .find(([, attributes]) => attributes.includes('aria-label="' + label + '"'))?.[2] ?? '';
  const fallbackPattern = /<noscript>([\s\S]*?)<\/noscript>/;
  const fallback = directory.match(fallbackPattern)?.[1] ?? '';
  const enhanced = directory.replace(fallbackPattern, '');
  const buttons = [...enhanced.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
    .map(([, attributes, content]) => ({
      attributes,
      name: content.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(),
    }));
  return { enhanced, fallback, buttons };
}

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv('GITHUB_TOKEN', undefined);
  const { getProjectReleases } = await import('@/lib/ecosystem-changelog');
  vi.spyOn(releases, 'getProjectReleases').mockImplementation(getProjectReleases);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

describe('ecosystem changelog', () => {
  it('opens XGo with collapsed releases in publication order and five visible projects', async () => {
    const requests = serveReleases(() => Response.json([
      release(xgo, 1), release(xgo, 2), release(xgo, 3, true), { ...release(xgo, 4), draft: true },
    ]));
    const english = await renderChangelog('en');
    const chinese = await renderChangelog('zh-CN', [], '');

    for (const [html, base, directoryLabel, moreLabel, pickerLabel] of [
      [english, '/changelog', 'Projects', 'Show more projects', 'Project XGo'],
      [chinese, '/zh-CN/changelog', '项目目录', '查看更多', '项目 XGo'],
    ]) {
      const versions = [...html.matchAll(/data-accordion-value="([^"]+)"[^>]*>\s*<button\b([^>]*)>/g)];
      expect(versions.map(([, version]) => version)).toEqual(['v1.0.2', 'v1.0.1']);
      for (const [, , attributes] of versions) expect(attributes).toContain('aria-expanded="false"');

      const { enhanced, fallback, buttons } = projectDirectory(html, directoryLabel);
      const links = [...enhanced.matchAll(/<a\b[^>]*\bhref="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
        .map(([, href, content]) => [content.replace(/<[^>]+>/g, ''), href]);
      expect(links).toEqual([
        ['XGo', base],
        ['LLGo', base + '?project=xgo-dev/llgo'],
        ['iXGo', base + '?project=goplus/ixgo'],
        ['SPX', base + '?project=goplus/spx'],
        ['XBuilder', base + '?project=goplus/builder'],
      ]);
      expect(enhanced).toMatch(/<a\b[^>]*aria-current="page"[^>]*>XGo/);
      expect(buttons.find(({ name }) => name.startsWith(moreLabel))?.attributes).toContain('aria-expanded="false"');
      const picker = buttons.find(({ attributes }) => attributes.includes('aria-haspopup="dialog"'));
      expect(picker?.name).toBe(pickerLabel);
      expect(picker?.attributes).toContain('aria-expanded="false"');
      expect(fallback).toContain('href="' + base + '?project=goplus/gogen"');
    }
    expect(english).toContain('XGo release notes');
    expect(chinese).toContain('XGo 版本发布');
    expect(requests.mock.calls).toEqual([[xgo, 1]]);
  });

  it('uses the gogen name in both locales and keeps the extra projects folded', async () => {
    const gogen = 'goplus/gogen';
    serveReleases(() => Response.json([release(gogen, 1)]));
    const english = await renderChangelog('en', [], gogen);
    const chinese = await renderChangelog('zh-CN', [], gogen);

    expect(english).toMatch(/<h1\b[^>]*>gogen release notes<\/h1>/);
    expect(chinese).toMatch(/<h1\b[^>]*>gogen 版本发布<\/h1>/);

    for (const [html, directoryLabel, moreLabel, pickerLabel] of [
      [english, 'Projects', 'Show more projects', 'Project gogen'],
      [chinese, '项目目录', '查看更多', '项目 gogen'],
    ]) {
      const { enhanced, fallback, buttons } = projectDirectory(html, directoryLabel);
      expect(html).not.toContain('Go+ generator');
      expect(enhanced).not.toContain('?project=goplus/gogen');
      expect(buttons.find(({ name }) => name.startsWith(moreLabel))?.attributes).toContain('aria-expanded="false"');
      expect(buttons.find(({ attributes }) => attributes.includes('aria-haspopup="dialog"'))?.name).toBe(pickerLabel);
      expect(fallback).toMatch(/<a\b[^>]*href="[^"]+\?project=goplus\/gogen"[^>]*aria-current="page"[^>]*>gogen<\/a>/);
    }
  });

  it('opens a project link, paginates that project, and switches projects from page one', async () => {
    const history = Array.from({ length: 31 }, (_, index) => release(llgo, index + 1));
    serveReleases((repository) => Response.json(repository === llgo ? history : [release(xgo, 1)]));
    const first = await renderChangelog('zh-CN', [], llgo);
    const second = await renderChangelog('zh-CN', ['2'], llgo);

    expect(first).toContain('LLGo 版本发布');
    expect(first).toContain('data-accordion-value="v1.0.31"');
    expect(first).not.toContain('data-accordion-value="v1.0.1"');
    expect(first).toContain('href="/zh-CN/changelog/2?project=xgo-dev/llgo"');
    expect(second).toContain('data-accordion-value="v1.0.1"');
    expect(second).not.toContain('data-accordion-value="v1.0.31"');
    expect(second).toContain('href="/zh-CN/changelog?project=xgo-dev/llgo"');
    expect(second).toContain('href="/zh-CN/changelog"');
    expect(second).not.toContain(release(xgo, 1).html_url);
  });

  it.each(['en', 'zh-CN'] as const)('shows the selected project introduction and documentation links in %s', async (lang) => {
    serveReleases(() => Response.json([]));
    const prefix = lang === 'en' ? '' : '/zh-CN';
    const cases = [
      [undefined, 'XGo', 'syntax for scripts', '脚本语法', '/docs', ''],
      [llgo, 'LLGo', 'compile Go programs', 'Go 编译器', '/docs/llgo', ''],
      ['goplus/llpyg', 'llpyg', 'Go bindings for Python', 'Python 库生成 Go 绑定',
        '/docs/llgo/language-support/python-support', lang === 'en' ? '#generate-a-binding' : '#生成绑定'],
      ['goplus/xai', 'XAI', 'Go library', 'Go 库', undefined, ''],
    ] as const;

    for (const [project, name, english, chinese, docsPath, fragment] of cases) {
      const html = await renderChangelog(lang, [], project);
      const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? '';
      const paragraph = header.match(/<\/h1>[\s\S]*?<p\b[^>]*>([\s\S]*?)<\/p>/)?.[1];
      const { description } = await generateMetadata({
        params: Promise.resolve({ lang }),
        searchParams: Promise.resolve({ project }),
      });
      expect(description, name).toContain(lang === 'en' ? english : chinese);
      expect(paragraph, name).toBe(renderToStaticMarkup(<>{description}</>));

      const url = new URL(prefix + '/changelog.md', 'http://localhost');
      if (project) url.searchParams.set('project', project);
      const response = await getReleaseMarkdown(new Request(url), { params: Promise.resolve({ lang, page: '1' }) });
      expect(response.status, name).toBe(200);
      const markdown = await response.text();
      expect(markdown.split('\n\n')[1], name).toBe(description);

      const htmlLinks = [...header.matchAll(/<a\b[^>]*href="(\/(?:zh-CN\/)?docs\b[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)];
      const markdownLinks = [...markdown.matchAll(/\[([^\]]+)\]\((\/(?:zh-CN\/)?docs\b[^)]*)\)/g)];
      const label = lang === 'en' ? name + ' documentation' : name + ' 文档';
      if (docsPath) {
        expect(htmlLinks.map(([, href, text]) => [href, text.replace(/<[^>]+>/g, '').trim()]), name)
          .toEqual([[prefix + docsPath + fragment, label]]);
        expect(markdownLinks.map(([, text, href]) => [href, text]), name)
          .toEqual([[prefix + docsPath + '.md' + fragment, label]]);
      } else {
        expect(htmlLinks, name).toHaveLength(0);
        expect(markdownLinks, name).toHaveLength(0);
        expect(header).not.toContain(label);
        expect(markdown).not.toContain(label);
      }
    }
  });

  it('rejects unknown projects, repeated query parameters and malformed page paths', async () => {
    const requests = serveReleases(() => Response.json([]));
    for (const project of ['goplus/unknown', [xgo, llgo]]) {
      await expect(renderChangelog('en', [], project)).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
    }
    for (const path of [['0'], ['2', '3'], ['nope'], ['9007199254740992']]) {
      await expect(renderChangelog('en', path)).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
    }
    expect(requests).not.toHaveBeenCalled();
  });

  it('shows the empty state for a project without stable releases', async () => {
    serveReleases(() => Response.json([]));
    expect(await renderChangelog('en')).toContain('No stable releases yet.');
    expect(await renderChangelog('zh-CN')).toContain('暂无正式发布。');
    await expect(renderChangelog('en', ['2'])).rejects.toMatchObject({ digest: 'NEXT_HTTP_ERROR_FALLBACK;404' });
  });

  it('shortens bare links while preserving authored labels, nested lists, code and repository-relative links', async () => {
    const pr = `https://github.com/${llgo}/pull/2946`;
    const compare = `https://github.com/${llgo}/compare/v1...v2`;
    const cross = `https://github.com/${xgo}/issues/81?tab=comments#issuecomment-2`;
    const body = [
      '* update by @cpunion in ' + pr,
      '  * [layout fix](' + pr + ')',
      '  * [' + compare + '](' + compare + ')',
      '  * ' + cross,
      '',
      'Read [layout docs](doc/layout.md) and `' + pr + '`.',
    ].join('\n');
    serveReleases(() => Response.json([{ ...release(llgo, 10), body }]));
    const html = await renderChangelog('en', [], llgo);

    expect(html).toContain(`href="${pr}"`);
    expect(html).toMatch(/>PR #2946<\/a>/);
    expect(html).toMatch(/>layout fix<\/a>/);
    expect(html).toContain(`href="${compare}"`);
    expect(html).toContain('>Compare changes</a>');
    expect(html).toContain(`href="${cross}"`);
    expect(html).toContain('>goplus/xgo Issue #81</a>');
    expect(html).toContain('<ul>\n<li>update');
    expect(html).toMatch(/PR #2946<\/a>\s*<ul>/);
    expect(html).toContain(`<code>${pr}</code>`);
    expect(html).toContain(`href="https://github.com/${llgo}/blob/v1.0.10/doc/layout.md"`);
    expect(html).toContain('Release 10');
    expect(html).toContain('data-accordion-value="v1.0.10"');
  });

  it('renders unsupported release-note protocols as inert text', async () => {
    const body = '[script](javascript:alert(1)) [data](data:text/plain,hello) [custom](custom:sample) [mail](mailto:docs@example.com)';
    serveReleases(() => Response.json([{ ...release(xgo, 10), body }]));
    const html = await renderChangelog('en');
    const response = await getReleaseMarkdown(new Request('http://localhost/changelog.md'), {
      params: Promise.resolve({ lang: 'en', page: '1' }),
    });
    const markdown = await response.text();

    expect(html).toContain('script');
    expect(html).toContain('data');
    expect(html).toContain('custom');
    expect(html).toContain('href="mailto:docs@example.com"');
    expect(html).not.toContain('href="javascript:');
    expect(html).not.toContain('href="data:');
    expect(html).not.toContain('href="custom:');
    expect(markdown).toContain('script data custom');
    expect(markdown).toContain('[mail](mailto:docs@example.com)');
    expect(markdown).not.toContain('[script](javascript:');
    expect(markdown).not.toContain('[data](data:');
    expect(markdown).not.toContain('[custom](custom:');
  });

  it('keeps adjacent and referenced unsafe links inert without reformatting surrounding Markdown', async () => {
    const body = '[first](jAvAsCrIpT:bad)[second][bad] ![logo][image] https://example.com\n\n[bad]: data:text/plain,bad\n[image]: https://example.com/logo.png';
    serveReleases(() => Response.json([{ ...release(xgo, 1), body }]));
    const html = await renderChangelog('en');
    const response = await getReleaseMarkdown(new Request('http://localhost/changelog.md'), {
      params: Promise.resolve({ lang: 'en', page: '1' }),
    });
    const markdown = await response.text();
    expect(html.replaceAll('<!-- -->', '')).toContain('firstsecond');
    expect(markdown).toContain('firstsecond ![logo](https://example.com/logo.png) https://example.com\n');
    expect(markdown).not.toMatch(/javascript:|data:text|\[bad\]:/i);
  });

  it('localizes links on reuse and picks up edited notes when a tag is refreshed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
    let body = 'https://github.com/goplus/xgo/compare/v1...v2';
    serveReleases(() => Response.json([{ ...release(xgo, 1), body }]));
    const markdown = async () => (await getReleaseMarkdown(new Request('http://localhost/changelog.md'), {
      params: Promise.resolve({ lang: 'en', page: '1' }),
    })).text();
    expect(await renderChangelog('en')).toContain('>Compare changes</a>');
    expect(await renderChangelog('zh-CN')).toContain('>比较改动</a>');
    expect(await markdown()).toContain(body);
    body = 'Corrected [example](new.xgo)';
    vi.setSystemTime(new Date('2026-12-01T01:00:01Z'));
    const href = 'https://github.com/goplus/xgo/blob/v1.0.1/new.xgo';
    expect(await renderChangelog('en')).toContain('href="' + href + '"');
    expect(await markdown()).toContain('Corrected [example](' + href + ')');
  });

  it('exports source links against each release tag and keeps Markdown examples literal', async () => {
    const tuple = 'demo/tupletype/tuple.xgo';
    const kwargs = 'demo/kwargs/run.xgo';
    const example = ['`[inline](demo.xgo)`', '', '~~~text', '[fenced](demo.xgo)', '~~~'].join('\n');
    const external = '[upstream](https://example.org/Guide?x=1&y=2 "Read me")';
    const badge = '![badge](https://example.org/badge.svg)';
    const body = [
      '* TupleTypes and TupleLits: [demo/tupletype](' + tuple + ')',
      '* Keyword Arguments and Tuples: [demo/kwargs][sample]',
      '* [section](#details) and ' + external,
      '* [' + badge + '](guide\\)s.md)',
      '', example, '', '[sample]: ' + kwargs,
    ].join('\n');
    const tag = 'v1.6.1';
    const releaseUrl = releasesUrl(xgo) + '/tag/' + tag;
    serveReleases(() => Response.json([
      { ...release(xgo, 2), tag_name: tag, html_url: releaseUrl, body },
      { ...release(xgo, 1), body: '[older][sample]\n\n[sample]: older.md' },
    ]));
    const html = await renderChangelog('en');
    const response = await getReleaseMarkdown(new Request('http://localhost/changelog.md'), {
      params: Promise.resolve({ lang: 'en', page: '1' }),
    });
    const markdown = await response.text();
    const blob = 'https://github.com/goplus/xgo/blob/v1.6.1/';
    for (const href of [blob + tuple, blob + kwargs, releaseUrl + '#details', blob + 'guide)s.md']) {
      expect(html).toContain('href="' + href + '"');
    }
    expect(markdown).toContain('* TupleTypes and TupleLits: [demo/tupletype](' + blob + tuple + ')');
    expect(markdown).toContain('[demo/kwargs](' + blob + kwargs + ')');
    expect(markdown).toContain('[older](https://github.com/goplus/xgo/blob/v1.0.1/older.md)');
    expect(markdown).toContain('[section](' + releaseUrl + '#details) and ' + external);
    expect(markdown).toContain('[' + badge + '](' + blob + 'guide\\)s.md)');
    expect(markdown).toContain(example);
  });

  it('uses the bundled release history and distinguishes a missing snapshot from an empty project', async () => {
    serveReleases(denied);
    const cached = await renderChangelog('en');
    expect(cached).toContain('href="https://github.com/goplus/xgo/releases/tag/v0.9.0"');
    expect(cached).toContain('Showing cached release history.');
    expect(cached).not.toContain(`href="${releasesUrl(llgo)}"`);
    const missing = await renderChangelog('zh-CN', [], llgo);
    expect(missing).toContain('此页暂无缓存');
    expect(missing).toContain(`href="${releasesUrl(llgo)}"`);
    expect(missing).not.toContain('暂无正式发布。');
  });

  it('merges fetched releases with cached ones when a later GitHub page fails', async () => {
    const history = Array.from({ length: 31 }, (_, index) => release(xgo, index + 1)).reverse();
    const requests = serveReleases((_, page) => page === 2 ? denied() :
      Response.json(history, { headers: { link: `<${githubApi}/repos/${xgo}/releases?page=2>; rel="next"` } }));
    const first = await renderChangelog('en', [], xgo);
    const second = await renderChangelog('en', ['2'], xgo);
    expect(requests.mock.calls).toEqual([[xgo, 1], [xgo, 2]]);
    expect(first).toContain('href="/changelog/2"');
    expect(second).toContain('href="/changelog"');
    expect(second).toContain(history[30].html_url);
    expect(second).toContain('data-accordion-value="v0.9.0"');
    expect(second).toContain('Showing cached release history.');
  });

  it('shares refreshes between languages, retries failed projects and retains successful history', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T00:00:00Z'));
    let available = false;
    const requests = serveReleases(() => available ? Response.json([release(llgo, 1)]) : denied());
    await Promise.all([renderChangelog('en', [], llgo), renderChangelog('zh-CN', [], llgo)]);
    expect(requests.mock.calls).toEqual([[llgo, 1]]);
    available = true;
    vi.setSystemTime(new Date('2026-12-01T00:02:00Z'));
    const fresh = await renderChangelog('zh-CN', [], llgo);
    expect(fresh).toContain(release(llgo, 1).html_url);
    expect(fresh).not.toContain('尚未获取完整的发布记录');
    available = false;
    vi.setSystemTime(new Date('2026-12-01T02:00:00Z'));
    const cached = await renderChangelog('en', [], llgo);
    expect(cached).toContain(release(llgo, 1).html_url);
    expect(cached).toContain('Showing cached release history.');
    expect(requests.mock.calls).toEqual([[llgo, 1], [llgo, 1], [llgo, 1]]);
  });

  it('bounds the wait across pages, shares partial history, then publishes the completed refresh', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const first = Promise.withResolvers<Response>();
    const second = Promise.withResolvers<Response>();
    const fetch = vi.fn().mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    vi.stubGlobal('fetch', fetch);
    const repository = releases.ecosystemRepositories[0];
    const readers = Promise.all([releases.getProjectReleases(repository), releases.getProjectReleases(repository)]);
    const received = vi.fn();
    void readers.then(received);

    await vi.advanceTimersByTimeAsync(1_500);
    first.resolve(Response.json([release(xgo, 2)], { headers: { link: '<page-2>; rel="next"' } }));
    await vi.advanceTimersByTimeAsync(500);
    expect(received).toHaveBeenCalledOnce();
    for (const history of await readers) {
      expect(history.failed).toBe(true);
      expect(history.entries.map(({ id }) => id)).toEqual(['v1.0.2', 'v0.9.0']);
    }

    second.resolve(Response.json([release(xgo, 1)]));
    await vi.advanceTimersByTimeAsync(0);
    const complete = await releases.getProjectReleases(repository);
    expect(complete.failed).toBe(false);
    expect(complete.entries.map(({ id }) => id)).toEqual(['v1.0.2', 'v1.0.1']);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('distinguishes a timed-out project without a snapshot from a successful empty retry', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    const slow = Promise.withResolvers<Response>();
    const fetch = vi.fn().mockReturnValueOnce(slow.promise).mockResolvedValueOnce(Response.json([]));
    vi.stubGlobal('fetch', fetch);
    const repository = releases.ecosystemRepositories[1];
    const received = vi.fn();
    void releases.getProjectReleases(repository).then(received);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(received).toHaveBeenCalledWith(expect.objectContaining({ entries: [], failed: true }));
    expect(await renderChangelog('zh-CN', [], llgo)).toContain('此页暂无缓存');

    await vi.advanceTimersByTimeAsync(60_000);
    const retry = releases.getProjectReleases(repository);
    await vi.advanceTimersByTimeAsync(0);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((await retry).failed).toBe(false);
    slow.resolve(Response.json([release(llgo, 1)]));
    await vi.advanceTimersByTimeAsync(0);
    expect((await releases.getProjectReleases(repository)).entries).toEqual([]);
    expect(await renderChangelog('zh-CN', [], llgo)).toContain('暂无正式发布。');
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
