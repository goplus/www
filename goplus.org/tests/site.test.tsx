import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { AppRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { PathnameContext, PathParamsContext, SearchParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';
import RootLayout, { metadata as rootMetadata } from '@/app/layout';
import LanguageLayout from '@/app/[lang]/layout';
import HomeLayout from '@/app/[lang]/(home)/layout';
import DocsLayout from '@/app/[lang]/docs/layout';
import ChangelogPage from '@/app/[lang]/(home)/changelog/[[...page]]/page';
import { EcosystemChangelogPage } from '@/components/ecosystem-changelog-page';
import BlogPage, {
  generateMetadata as generateBlogMetadata,
  generateStaticParams as generateBlogStaticParams,
} from '@/app/[lang]/(home)/blog/[[...slug]]/page';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextRequest } from 'next/server';
import { unstable_doesMiddlewareMatch } from 'next/experimental/testing/server';
import HomePage, { generateMetadata as generateHomeMetadata } from '@/app/[lang]/(home)/page';
import NotFoundPage from '@/app/[lang]/not-found';
import DocsPage, {
  generateMetadata as generateDocsMetadata,
  generateStaticParams as generateDocsStaticParams,
} from '@/app/[lang]/docs/[[...slug]]/page';
import { GET as getLlms } from '@/app/llms.txt/route';
import { GET as getFullLlms } from '@/app/llms-full.txt/route';
import { GET as getMarkdown, generateStaticParams as markdownParams } from '@/app/llms.mdx/[...path]/route';
import { GET as getSearch } from '@/app/api/search/route';
import { GET as getEnglishImage, generateStaticParams as englishImageParams } from '@/app/og/docs/[...slug]/route';
import { GET as getChineseImage, generateStaticParams as chineseImageParams } from '@/app/[lang]/og/docs/[...slug]/route';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import proxy, { config as proxyConfig } from '@/proxy';
import * as releasePages from '@/lib/changelog-page';
import { ecosystemRepositories, repositoryKey } from '@/lib/ecosystem-changelog';
import { getBlogPosts, getDocsPageTree, source } from '@/lib/source';
import { getPageEditUrl, getPageGitHubUrl, getPageSources, siteRepositoryUrl, upstreamUrl } from '@/lib/upstream';
import { appName, getPageImageUrl, homePaths, siteOrigin } from '@/lib/shared';
import { cn } from '@/lib/cn';
import { getMDXComponents, useMDXComponents } from '@/components/mdx';
import { ContentPageFooter, ContentPageSources } from '@/components/docs-page';
import { SiteProvider } from '@/components/site-provider';
import manifest from '@/content/sources.json';
import coverage from '@/content/upstream-coverage.json';
import { homeSceneMotion, homeScenarios } from '@/lib/home-scenarios';
import { getLayoutTabs } from 'fumadocs-ui/layouts/shared';
import { useI18n } from 'fumadocs-ui/contexts/i18n';
import { flattenTree } from 'fumadocs-core/page-tree';

type Locale = 'en' | 'zh-CN';
const pageProps = (lang: Locale, slug?: string[]) => ({ params: Promise.resolve({ lang, slug }) });
const localeOf = (pathname: string): Locale => /^\/zh-CN(?:\/|$)/.test(pathname) ? 'zh-CN' : 'en';

function renderSite(children: ReactNode, pathname: string, searchParams = new URLSearchParams(), push = vi.fn()) {
  const router = {
    bfcacheId: 'site-test',
    back() {},
    forward() {},
    refresh() {},
    hmrRefresh() {},
    push,
    replace() {},
    prefetch() {},
  };
  return renderToStaticMarkup(
    <AppRouterContext value={router}>
      <PathnameContext value={pathname}>
        <PathParamsContext value={{ lang: localeOf(pathname) }}>
          <SearchParamsContext value={searchParams}>
            {children}
          </SearchParamsContext>
        </PathParamsContext>
      </PathnameContext>
    </AppRouterContext>,
  );
}

async function renderPage(children: ReactNode, pathname: string, Layout: typeof HomeLayout | typeof DocsLayout, searchParams?: URLSearchParams) {
  const section = await Layout({ ...pageProps(localeOf(pathname)), children });
  const localized = await LanguageLayout({ children: section, params: Promise.resolve({ lang: localeOf(pathname) }) });
  return renderSite(await RootLayout({ children: localized }), pathname, searchParams);
}

function expectDesktopSidebar(html: string, locale: 'en' | 'zh-CN') {
  const collapseLabel = locale === 'zh-CN' ? '折叠侧栏' : 'Collapse Sidebar';
  const sidebar = [...html.matchAll(/<aside\b([^>]*)>([\s\S]*?)<\/aside>/g)]
    .find(([, , content]) => content.includes(`aria-label="${collapseLabel}"`));
  expect(sidebar).toBeDefined();

  const [, sidebarAttributes = '', sidebarContent = ''] = sidebar ?? [];
  const sidebarId = sidebarAttributes.match(/\bid="([^"]+)"/)?.[1];
  expect(sidebarId).toBeTruthy();
  const button = [...sidebarContent.matchAll(/<button\b[^>]*>/g)]
    .map(([tag]) => tag)
    .find((tag) => tag.includes(`aria-label="${collapseLabel}"`));
  expect(button).toContain(`aria-controls="${sidebarId}"`);
  expect(button).toContain('aria-expanded="true"');
}

function expectHomeLinks(html: string, locale: Locale) {
  const docs = locale === 'en' ? '/docs' : '/zh-CN/docs';
  const header = html.match(/<header\b[^>]*>([\s\S]*?)<\/header>/)?.[1] ?? '';
  const navigation = [...header.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)].map(([, attrs, contents]) => [
    attrs.match(/\bhref="([^"]+)"/)?.[1],
    attrs.match(/\baria-label="([^"]+)"/)?.[1] ?? contents.replace(/<[^>]+>/g, ''),
  ]);
  expect(navigation).toEqual(expect.arrayContaining([
    [homePaths[locale], 'XGo'], [docs, locale === 'en' ? 'Docs' : '文档'],
    ['https://github.com/goplus/www', 'GitHub'], ['https://discord.gg/mYjWCJDcAr', 'Discord'], ['https://x.com/xgodev', 'X'],
  ]));
  const allowed = new Set([
    homePaths[locale], locale === 'en' ? '/changelog' : '/zh-CN/changelog',
    ...source.getPages(locale).map((page) => page.url),
    'https://play.xgo.dev/', 'https://x.qiniu.com/project/Waiting/xgo-home-demo', 'https://repl.xgo.dev/', 'https://x.com/xgodev',
    'https://discord.gg/mYjWCJDcAr', upstreamUrl, siteRepositoryUrl,
  ]);
  const links = [...html.matchAll(/<a\b[^>]*\bhref="([^"]+)"/g)].map(([, href]) => href);
  expect(links).toEqual(expect.arrayContaining([
    docs, docs + '/getting-started/installation', docs + '/llgo/tutorials/analyze-measurements',
    docs + '/xbuilder', 'https://x.qiniu.com/project/Waiting/xgo-home-demo',
  ]));
  for (const href of links) {
    if (href.startsWith('#')) expect(html).toContain(`id="${href.slice(1)}"`);
    else expect(allowed.has(href), href).toBe(true);
  }
}

function expectSiteFooter(html: string, locale: Locale, hasPagination = false) {
  const chinese = locale === 'zh-CN';
  const footers = [...html.matchAll(/<footer class="site-footer">([\s\S]*?)<\/footer>/g)];
  expect(footers).toHaveLength(1);
  const [footer] = footers;
  expect(footer.index).toBeGreaterThan(html.lastIndexOf('</main>'));
  expect(footer[1]).toContain(`href="${homePaths[locale]}"`);
  expect(footer[1]).toContain(`href="${chinese ? '/zh-CN/changelog' : '/changelog'}"`);
  expect(footer[1]).toContain(chinese ? '网站样式' : 'Site style');
  expect(footer[1]).toMatch(/<button\b[^>]*aria-haspopup="dialog"[^>]*>/);
  expect(footer[1]).toContain(chinese ? '样式 1 · 无衬线' : 'Style 1 · Sans serif');
  expect(html.includes(`aria-label="${chinese ? '文档翻页' : 'Document pagination'}"`)).toBe(hasPagination);
}

describe('site navigation and metadata', () => {
  it.each([
    ['/docs/tutorials/functions', ['zh-CN', '简体中文'], [], '/zh-CN/docs/tutorials/functions'],
    ['/zh-CN/docs/tutorials/functions', ['en', 'English'], [], '/docs/tutorials/functions'],
    ['/docs/tutorials/functions', ['zh-CN', '简体中文（此页暂无译文）'], ['/docs/tutorials/functions'], '/docs/tutorials/functions?translation=zh-CN'],
    ['/en/docs', ['zh-CN', '简体中文（此页暂无译文）'], ['/docs'], '/docs?translation=zh-CN'],
    ['/blog/post', ['zh-CN', '简体中文（此页暂无译文）'], ['/blog/post'], '/blog/post?translation=zh-CN'],
    ['/en/changelog/2?project=xgo-dev/llgo', ['zh-CN', '简体中文'], [], '/zh-CN/changelog/2?project=xgo-dev/llgo'],
    ['/zh-CN/changelog?project=goplus/llpyg', ['en', 'English'], [], '/changelog?project=goplus/llpyg'],
  ] as const)('navigates from %s with the language control in the Next.js router', (address, [target, name], untranslatedPaths, destination) => {
    const url = new URL(address, siteOrigin);
    const { pathname } = url;
    const push = vi.fn();
    let direction: ReturnType<typeof useI18n> = {};

    function LanguageControl() {
      direction = useI18n();
      return null;
    }

    renderSite(
      <SiteProvider locale={localeOf(pathname)} untranslatedPaths={untranslatedPaths}><LanguageControl /></SiteProvider>,
      pathname,
      undefined,
      push,
    );
    expect(direction.locales).toContainEqual({ locale: target, name });
    expect(direction.onChange).toBeDefined();
    vi.stubGlobal('location', url);
    try {
      direction.onChange!(target);
    } finally {
      vi.unstubAllGlobals();
    }
    expect(push).toHaveBeenCalledExactlyOnceWith(destination);
  });

  it.each(['en', 'zh-CN'] as const)('lists every blog article and keeps Blog out of the documentation sidebar in %s', async (locale) => {
    const path = locale === 'en' ? '/blog' : '/zh-CN/blog';
    const html = await renderPage(await BlogPage(pageProps(locale)), path, HomeLayout);
    expectSiteFooter(html, locale);
    expect(html).toContain('<h1');
    expect(html).toContain('id="main-content"');
    expect(html).not.toContain(`aria-label="${locale === 'en' ? 'Collapse Sidebar' : '折叠侧栏'}"`);
    const posts = source.getPages(locale).filter((page) => page.slugs[0] === 'blog' && page.slugs.length > 1);
    expect(posts.length).toBeGreaterThan(0);
    for (const post of posts) {
      expect(post.url.startsWith(path + '/')).toBe(true);
      expect(html).toContain(`href="${post.url}"`);
    }
    expect(getDocsPageTree(locale).children.some((node) => node.type === 'folder' && node.$ref?.folder === 'blog')).toBe(false);
  });
  it.each(['en', 'zh-CN'])('gives each project a sidebar rooted at its own guide in %s', (locale) => {
    const tabs = getLayoutTabs(getDocsPageTree(locale));
    const docs = locale === 'en' ? '/docs' : '/zh-CN/docs';
    expect(tabs[0]?.url).toBe(docs);
    for (const slug of ['llgo', 'ixgo', 'xbuilder', 'spx']) {
      const root = tabs.find((tab) => tab.url === `${docs}/${slug}`)?.$folder;
      expect(root, slug).toBeDefined();
      const pages = flattenTree(root!.children);
      expect(pages.every((page) => page.url === `${docs}/${slug}` || page.url.startsWith(`${docs}/${slug}/`))).toBe(true);
    }
    const main = flattenTree(tabs[0].$folder!.children);
    expect(main.some((page) => page.url === `${docs}/getting-started/installation`)).toBe(true);
    expect(tabs.map(tab => tab.url)).toEqual([docs, ...['llgo', 'ixgo', 'xbuilder', 'spx'].map(slug => docs + '/' + slug)]);
    const urls = main.map(page => page.url);
    expect(urls).toEqual([...new Set(urls)]);
    expect(main.every(page => page.$ref && !page.url.includes('#'))).toBe(true);
    expect(urls.slice(0, 7)).toEqual(['', '/concepts/why-xgo', '/xgo-from-scratch', '/xgo-for-go-developers',
      '/applications/engineering', '/applications/stem-education', '/applications/data-science'].map(path => docs + path));
    const children = tabs[0].$folder!.children;
    expect(children.find(node => node.type === 'page' && node.url === docs + '/ecosystem')).toBeDefined();
    const frameworks = children.find(node => node.type === 'folder' && node.$ref?.folder.endsWith('/(class-frameworks)'));
    expect(frameworks?.type === 'folder' && flattenTree(frameworks.children).map(page => page.url).slice(-3))
      .toEqual(['/mcp', '/yap', '/cobra'].map(path => docs + path));
    const capstone = urls.indexOf(docs + '/tutorials/readings-cli');
    expect(urls[capstone - 1]).toBe(docs + '/tutorials/concurrency');
    const otherProjects = ['llgo', 'ixgo', 'xbuilder', 'spx', 'blog'];
    expect([...urls].sort()).toEqual(source.getPages(locale).filter(page => !otherProjects.includes(page.slugs[0]))
      .map(page => page.url).sort());
  });

  it.each(['en', 'zh-CN'] as const)('groups every LLGo page into the collapsible sidebar in %s', (locale) => {
    const overview = source.getPage(['llgo'], locale)!;
    const root = getLayoutTabs(getDocsPageTree(locale)).find(tab => tab.url === overview.url)!.$folder!;
    const sections = root.children.filter(node => node.type === 'folder');
    expect(sections.map(section => section.name)).toEqual(locale === 'en'
      ? ['Getting started', 'Tutorial paths', 'Language and library support', 'Compilation targets',
        'Build, test, and debug', 'Bindings and examples', 'Reference and internals']
      : ['入门', '教程路线图', '语言与库支持', '编译目标', '工程开发', '绑定、生态与示例', '技术参考与编译器原理']);
    for (const section of sections) {
      expect(section.collapsible).not.toBe(false);
      const sectionUrl = section.index?.url;
      expect(sectionUrl).toBe(overview.url + '/' + section.$ref?.folder.split('/').at(-1));
      const children = flattenTree(section.children).filter(page => !page.url.includes('#'));
      expect(children.length).toBeGreaterThan(0);
      expect(children.every(page => page.url.startsWith(sectionUrl + '/'))).toBe(true);
    }
    const urls = flattenTree(root.children).map(page => page.url).filter(url => !url.includes('#'));
    expect(urls.sort()).toEqual(source.getPages(locale).filter(page => page.slugs[0] === 'llgo').map(page => page.url).sort());
  });

  it.each([
    ['en', '/docs', 'Continuous integration', 'run-package-tests-in-github-actions'],
    ['zh-CN', '/zh-CN/docs', '持续集成', '在-github-actions-中运行包测试'],
  ] as const)('links to the LLGo CI heading from the build group in %s', (locale, docs, label, anchor) => {
    const root = getLayoutTabs(getDocsPageTree(locale)).find(tab => tab.url === `${docs}/llgo`)?.$folder;
    const buildGroup = root?.children
      .filter(node => node.type === 'folder')
      .find(node => node.$ref?.folder === 'llgo/build-test-debug');
    expect(buildGroup).toBeDefined();

    const shortcut = buildGroup?.children
      .filter(node => node.type === 'page')
      .find(node => node.name === label);
    const ecosystemUrl = `${docs}/llgo/bindings-and-examples/ecosystem`;
    expect(shortcut?.url).toBe(`${ecosystemUrl}#${anchor}`);

    const [route, fragment] = shortcut!.url.split('#');
    const page = source.getPageByUrl(route, locale);
    expect(page?.locale).toBe(locale);
    expect(page?.data.toc.map(({ url }) => decodeURIComponent(url))).toContain(`#${fragment}`);
  });

  it.each(['en', 'zh-CN'] as const)('renders sidebar ownership and pagination for framework and project guides in %s', async (locale) => {
    const docs = locale === 'en' ? '/docs' : '/zh-CN/docs';
    const cases = [
      ['SPX', 'spx/tutorials/score-game', 'spx/tutorials/messages-and-state', 'spx/tutorials/clones-and-animation'],
      ['LLGo', 'llgo/tutorials/analyze-measurements', 'llgo/tutorials/python', 'llgo/tutorials/webassembly'],
      ['XGo', 'yap', 'mcp', 'cobra'],
    ] as const;
    for (const [project, slug, previous, next] of cases) {
      const path = docs + '/' + slug;
      const html = await renderPage(await DocsPage(pageProps(locale, slug.split('/'))), path, DocsLayout);
      const sidebar = html.split('id="nd-sidebar"')[1]?.split('</aside>')[0] ?? '';
      const dialogs = [...sidebar.matchAll(/<button[^>]*aria-haspopup="dialog"[^>]*>([\s\S]*?)<\/button>/g)];
      expect(dialogs.some(([, contents]) => contents.includes('>' + project + '<'))).toBe(true);
      if (project !== 'XGo') expect(sidebar).not.toContain('href="' + docs + '/tutorials/functions"');

      const label = locale === 'en' ? 'Document pagination' : '文档翻页';
      const footer = html.split(`aria-label="${label}"`)[1]?.split('</article>')[0] ?? '';
      const links = [...footer.matchAll(/href="([^"]+)"/g)].map(([, href]) => href);
      expect(links).toEqual([previous, next].filter(Boolean).map((item) => docs + '/' + item));
    }
  });

  it.each([
    ['en', '/docs', 'Overview', 'Why XGo?', 'XGo Overview', 'Why XGo Exists'],
    ['zh-CN', '/zh-CN/docs', '概览', '为什么设计 XGo', 'XGo 概览', 'XGo 的设计初衷'],
  ] as const)('uses distinct navigation labels and article titles for the XGo entry in %s', async (
    locale, docs, overviewLabel, whyLabel, overviewTitle, whyTitle,
  ) => {
    const tab = getLayoutTabs(getDocsPageTree(locale))[0];
    const pages = flattenTree(tab.$folder!.children);
    const whyPath = `${docs}/concepts/why-xgo`;
    expect(pages.slice(0, 2).map(({ name, url }) => ({ name, url }))).toEqual([
      { name: overviewLabel, url: docs },
      { name: whyLabel, url: whyPath },
    ]);
    expect(pages.filter((page) => page.url === whyPath)).toHaveLength(1);

    const [overview, why] = pages;
    expect(source.getNodePage(overview, locale)?.data.title).toBe(overviewTitle);
    expect(source.getNodePage(why, locale)?.data.title).toBe(whyTitle);
    const html = await renderPage(await DocsPage(pageProps(locale, ['concepts', 'why-xgo'])), whyPath, DocsLayout);
    expect(html).toMatch(new RegExp(`<h1[^>]*>${whyTitle}</h1>`));
  });

  it.each(['en', 'zh-CN'] as const)('renders the Overview section links in the desktop contents in %s', async (locale) => {
    const overview = source.getPage([], locale)!;
    const html = await renderPage(await DocsPage(pageProps(locale)), overview.url, DocsLayout);
    expectSiteFooter(html, locale, true);
    const toc = html.split('id="nd-toc"')[1]?.split('</aside>')[0];
    expect(toc).toBeDefined();
    for (const { url } of overview.data.toc) {
      expect(toc).toContain('href="' + url + '"');
    }
  });

  it.each([
    ['en', 'xgo-documentation-directory'],
    ['zh-CN', 'xgo-文档目录'],
  ] as const)('keeps the overview directory in XGo sidebar order in %s', (locale, headingId) => {
    const overview = source.getPage([], locale)!;
    const Body = overview.data.body;
    const html = renderSite(<Body components={getMDXComponents()} />, overview.url);
    const directory = html.split('id="' + headingId + '"')[1]?.split('</table>')[0];
    expect(directory).toBeDefined();
    const destinations = [...(directory ?? '').matchAll(/<td\b[^>]*>\s*<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/td>[\s\S]*?<\/tr>/g)]
      .map(([, url]) => url);

    const xgo = getLayoutTabs(getDocsPageTree(locale)).find(tab => tab.url === overview.url)!;
    // The overview and its three introductory pages precede the directory sections.
    const introduction = new Set(['', '/concepts/why-xgo', '/xgo-from-scratch', '/xgo-for-go-developers']
      .map(slug => overview.url + slug));
    const sections = xgo.$folder!.children
      .map(node => flattenTree([node])[0]?.url)
      .filter(url => url && !introduction.has(url));
    expect(destinations).toEqual(sections);
  });

  it.each([
    ['en', [], [
      ['learning-path', 'choose-your-starting-point'],
      ['from-a-first-program-to-a-large-project', 'how-to-guides'],
      ['go-further', 'xgo-documentation-directory'],
    ]],
    ['zh-CN', [], [
      ['学习路径', '从哪里开始'],
      ['从第一个程序到大型项目', '实作指南'],
      ['继续学习', 'xgo-文档目录'],
    ]],
    ['en', ['ecosystem'], [['class-frameworks-and-tools', 'libraries-and-language-integrations']]],
    ['zh-CN', ['ecosystem'], [['类框架和其他工具', '库与语言集成']]],
  ] as const)('preserves legacy bookmarks in %s for %j', (locale, slugs, anchors) => {
    const page = source.getPage([...slugs], locale)!;
    const Body = page.data.body;
    const html = renderSite(<Body components={getMDXComponents()} />, page.url);
    for (const [legacy, current] of anchors) {
      expect(html).toMatch(new RegExp(
        '<div[^>]*id="' + legacy + '"[^>]*></div>\\s*<h2[^>]*id="' + current + '"',
      ));
    }
  });

  it.each(['en', 'zh-CN'] as const)('renders the site footer below the changelog in %s', async (locale) => {
    using history = vi.spyOn(releasePages, 'getReleasePage');
    history.mockResolvedValue({ releases: [], failed: false, hasOlder: false });
    const releasePage = await ChangelogPage({ ...pageProps(locale), searchParams: Promise.resolve({}) });
    const page = await EcosystemChangelogPage(releasePage.props);
    const path = locale === 'en' ? '/changelog' : '/zh-CN/changelog';
    expectSiteFooter(await renderPage(page, path, HomeLayout), locale);
  });

  it('staggers the letters across frames and leaves each settled headline time to read', () => {
    const { intervalMs, springMs, enterDelayMs, exitDelayMs } = homeSceneMotion;
    const frameMs = 1000 / 60;
    for (const delay of [enterDelayMs, exitDelayMs]) {
      expect(delay(1) - delay(0)).toBeGreaterThan(frameMs);
    }
    for (const scene of homeScenarios) {
      for (const title of [scene.en.tab, scene['zh-CN'].word]) {
        const last = Array.from(title).length - 1;
        // Even the shortest label should still be rolling at the half-second mark.
        const settledAt = springMs + Math.max(exitDelayMs(last), enterDelayMs(last));
        expect(settledAt, title).toBeGreaterThan(500);
        expect(intervalMs - settledAt, title).toBeGreaterThanOrEqual(2_500);
      }
    }
  });

  it.each(['en', 'zh-CN'] as const)('renders the localized home page, examples and navigation in %s', async (locale) => {
    const zh = locale === 'zh-CN';
    const home = zh ? '/zh-CN' : '/';
    const html = await renderPage(await HomePage(pageProps(locale)), home, HomeLayout);
    expectSiteFooter(html, locale);
    expectHomeLinks(html, locale);
    expect(html).toContain(`<html lang="${locale}"`);
    expect(html).toContain('href="#main-content"');
    expect(html).toContain(`aria-label="${zh ? '展开或收起菜单' : 'Toggle Menu'}"`);
    expect(html).toContain(`aria-label="${zh ? '用 XGo 开发工程项目' : 'XGo for Engineering'}"`);
    expect([...html.matchAll(/<button[^>]*role="tab"[^>]*>([^<]+)<\/button>/g)].map(([, label]) => label))
      .toEqual(zh ? ['工程项目', '数据科学', 'STEM 与游戏'] : ['Engineering', 'Data Science', 'STEM &amp; Games']);
    const labels = zh
      ? ['安装 XGo', '文件名如何决定代码的用途？', '算术平均值', '示例输出', '配置 XGo 与 Python 环境', '角色位移', '查看游戏源码', '预期输出']
      : ['Install XGo', 'What does the filename do?', 'Arithmetic mean', 'Demo output', 'Set up XGo with Python', 'Sprite movement', 'View game source', 'Expected output'];
    for (const label of labels) expect(html).toContain(label);
    expect(html.match(zh ? / 运行<\/button>/g : / Run<\/button>/g)).toHaveLength(2);
    for (const text of ['XGo := C * Go * Python * JavaScript + Scratch', 'strings.ToUpper(name)', 'statistics.mean(list)', 'sum/float64(len(values))']) {
      expect(html).toContain(text);
    }
    const heroImages = [...html.matchAll(/<img\b[^>]*src="\/home\/(engineering|data|game)\.webp"[^>]*>/g)];
    expect(heroImages.map(([, scene]) => scene)).toEqual(['engineering']);
    expect(heroImages[0][0]).toContain('fetchPriority="high"');
    expect(html).toMatch(/<pre\b[^>]*role="group"[^>]*tabindex="0"[^>]*aria-label="Kiko.spx"/i);
    expect(html.match(zh ? /对照 Go 版本/g : /Compare with Go/g)).toHaveLength(2);
    expect(html.match(/<textarea\b/g)).toHaveLength(1);
    for (const label of ['Calf.spx', 'get.yap', 'hello_cmd.gox', ...['SPX', 'YAP', 'Cobra'].map(name => name + ' · xgo_autogen.go')]) {
      const start = html.indexOf(`aria-label="${label}"><code>`);
      expect(start, label).toBeGreaterThan(-1);
      expect(html.slice(start, html.indexOf('</code>', start)), label).toContain('data-syntax="token-');
    }
    const metadata = await generateHomeMetadata(pageProps(locale));
    expect(metadata.alternates?.canonical).toBe(home);
    expect(metadata.alternates?.languages).toMatchObject({ en: '/', 'zh-CN': '/zh-CN' });
  });

  it('provides a recovery link on the actual 404 page', () => {
    const english = renderSite(<NotFoundPage />, '/absent');
    const chinese = renderSite(<NotFoundPage />, '/zh-CN/absent');
    expect(english).toContain('Page not found');
    expect(english).toContain('href="/docs"');
    expect(chinese).toContain('未找到页面');
    expect(chinese).toContain('href="/zh-CN/docs"');
  });

  it('builds stable localized image URLs without mutating page slugs', () => {
    const page = { slugs: ['tutorials', 'functions'] };
    expect(getPageImageUrl(page)).toEqual({ segments: ['tutorials', 'functions', 'image.png'], url: '/og/docs/tutorials/functions/image.png' });
    expect(page.slugs).toEqual(['tutorials', 'functions']);
    expect(getPageImageUrl({ slugs: [] }).url).toBe('/og/docs/image.png');
    expect(getPageImageUrl({ slugs: ['getting-started', 'hello-world'], locale: 'zh-CN' }).url)
      .toBe('/zh-CN/og/docs/getting-started/hello-world/image.png');
  });

  it('renders the Simplified Chinese document shell with the correct page language', async () => {
    const page = source.getPage(['getting-started', 'hello-world'], 'zh-CN')!;
    const html = await renderPage(await DocsPage(pageProps('zh-CN', page.slugs)), page.url, DocsLayout);
    expect(html).toContain('<html lang="zh-CN"');
    expect(html).toContain('你的第一个 XGo 程序');
    expectDesktopSidebar(html, 'zh-CN');
  });

  it('lists every real document in the sitemap and the sitemap in robots', () => {
    expect(new URL(rootMetadata.metadataBase!).origin).toBe(siteOrigin);
    const entries = sitemap();
    const urls = new Map(entries.map((entry) => [entry.url, entry]));
    expect(urls.size).toBe(entries.length);
    for (const page of source.getPages()) {
      const url = new URL(page.url, siteOrigin).href;
      expect(urls.has(url), url).toBe(true);
      expect(urls.get(url)?.lastModified).toEqual(page.data.lastModified);
    }
    for (const prefix of ['', '/zh-CN']) {
      const base = siteOrigin + prefix + '/changelog';
      expect(urls.has(siteOrigin + (prefix || '/'))).toBe(true);
      expect(urls.has(base)).toBe(true);
      expect(urls.has(base + '/1')).toBe(false);
      expect(urls.has(base + '/2')).toBe(true);
      expect(urls.has(base + '?project=goplus/xgo')).toBe(false);
      expect(urls.has(base + '?project=xgo-dev/llgo')).toBe(true);
      expect(urls.has(base + '/2?project=xgo-dev/llgo')).toBe(true);
      expect(urls.has(base + '/2?project=goplus/xai')).toBe(false);
    }
    expect(robots()).toEqual({ rules: { userAgent: '*', allow: '/' }, sitemap: `${siteOrigin}/sitemap.xml` });
  });
});

describe('actual documentation content and provenance', () => {
  it('maps every retired Tutorial lesson to existing pages and sections in both editions', () => {
    const lessons = coverage.projects['goplus/tutorial'].files;
    expect(lessons.length).toBeGreaterThan(0);
    for (const { legacyUrl, siteUrls } of lessons) {
      for (const prefix of ['/docs/', '/zh-CN/docs/']) {
        expect(siteUrls.some((url) => url.startsWith(prefix)), legacyUrl).toBe(true);
      }
    }
    for (const href of new Set(lessons.flatMap((lesson) => lesson.siteUrls))) {
      if (!href.startsWith('/')) continue;
      const [path, anchor] = href.split('#');
      const page = source.getPageByUrl(path, localeOf(path));
      expect(page?.url, href).toBe(path);
      if (anchor) expect(page?.data.toc.map(({ url }) => decodeURIComponent(url)), href).toContain('#' + anchor);
    }
  });

  it.each(['en', 'zh-CN'] as const)('resolves every release project documentation target in %s', (locale) => {
    for (const repository of ecosystemRepositories) {
      const { description, docsPath, docsSection } = repository;
      expect(description[locale].trim(), repositoryKey(repository)).not.toBe('');
      if (!docsPath) continue;

      const url = (locale === 'en' ? '' : '/zh-CN') + docsPath;
      const page = source.getPageByUrl(url, locale);
      expect(page?.locale, url).toBe(locale);
      if (docsSection) {
        expect(page?.data.toc.map(({ url }) => decodeURIComponent(url)), url).toContain('#' + docsSection[locale]);
      }
    }
  });

  it('compiles each localized MDX page and exposes the language route params', async () => {
    expect(source.getPages().length).toBe(Object.keys(manifest.pages).length);
    const englishSlugs = source.getPages('en').map((page) => page.slugs.join('/')).sort();
    const chineseSlugs = source.getPages('zh-CN').map((page) => page.slugs.join('/')).sort();
    expect(englishSlugs).toEqual(expect.arrayContaining(chineseSlugs));
    expect(chineseSlugs).toContain('tutorials/process-collections');
    const docs = source.getPages().filter((page) => page.slugs[0] !== 'blog');
    expect(generateDocsStaticParams()).toEqual(docs.map((page) => ({ lang: page.locale, slug: page.slugs })));
    for (const lang of ['en', 'zh-CN'] as const) {
      const blogParams = generateBlogStaticParams().filter((params) => params.lang === lang);
      expect(blogParams).toEqual([{ lang, slug: [] }, ...getBlogPosts(lang).map((page) => ({ lang, slug: page.slugs.slice(1) }))]);
    }
    for (const page of source.getPages()) {
      expect(typeof page.data.body).toBe('function');
      expect((await page.data.getText('processed')).trim().length).toBeGreaterThan(0);
      const locale = page.locale === 'zh-CN' ? 'zh-CN' : 'en';
      const blog = page.slugs[0] === 'blog';
      const props = pageProps(locale, blog ? page.slugs.slice(1) : page.slugs);
      const Page = blog ? BlogPage : DocsPage;
      expect(await Page(props)).toBeTruthy();
      const getMetadata = blog ? generateBlogMetadata : generateDocsMetadata;
      const metadata = await getMetadata(props);
      expect(metadata.description).toBe(page.data.description);
      expect(metadata.alternates?.canonical).toBe(page.url);
      expect(metadata.openGraph).toMatchObject({ type: 'article', url: page.url, images: [getPageImageUrl(page).url] });
      const siteName = locale === 'zh-CN' ? 'XGo 文档' : appName;
      expect(metadata.title).toEqual(page.data.title === siteName ? { absolute: siteName } : page.data.title);
      expect(metadata.alternates?.languages).toEqual({
        en: source.getPage(page.slugs, 'en')!.url,
        ...(source.getPage(page.slugs, 'zh-CN') ? { 'zh-CN': source.getPage(page.slugs, 'zh-CN')!.url } : {}),
      });
    }
  });

  it('renders a real MDX document with its source disclosure inside the actual layouts', async () => {
    const page = source.getPage(['getting-started', 'hello-world'])!;
    const html = await renderPage(await DocsPage(pageProps('en', page.slugs)), page.url, DocsLayout);
    expect(html).toContain(page.data.title);
    expectDesktopSidebar(html, 'en');
    expect(html).toContain('Sources for this page');
    expect(html).toContain('Hello world');
    expect(html).toContain(getPageSources(page.path).repositories[0].files[0].url);
    expect(html).toContain('Apache-2.0');
  });

  it('shows each pinned repository license in the HTML source disclosure', () => {
    const html = renderToStaticMarkup(<ContentPageSources path="(xgo)/toolchain/debug-and-profile.mdx" locale="en" />);
    for (const [repository, license] of [['goplus/xgo', 'Apache-2.0'], ['go-delve/delve', 'MIT'], ['golang/go', 'BSD-3-Clause']]) {
      expect(html).toMatch(new RegExp(`href="https://github.com/${repository}/blob/[0-9a-f]{40}/LICENSE">${license}</a>`));
    }
    const game = renderToStaticMarkup(<ContentPageSources path="spx/examples/aircraft-war.mdx" locale="zh-CN" />);
    expect(game).toContain('未声明仓库许可证');
    expect(game).not.toMatch(/\/LICENSE"/);
  });

  it('labels named source files and anonymous Go snippets while leaving plain output uncaptioned', () => {
    const page = source.getPage(['toolchain', 'load-and-check-packages'], 'en')!;
    const Body = page.data.body;
    const html = renderSite(<Body components={getMDXComponents()} />, page.url);
    const figures = html.match(/<figure\b[^>]*>[\s\S]*?<\/figure>/g) ?? [];
    const go = figures.filter(block => block.includes('data-language="go"'));
    expect(go.some(block => /<figcaption[^>]*>main\.go<\/figcaption>/.test(block))).toBe(true);
    expect(go.some(block => /<figcaption[^>]*><span[^>]*>Go<\/span><\/figcaption>/.test(block))).toBe(true);
    expect(figures.find(block => block.includes('data-language="text"'))).not.toContain('<figcaption');
  });

  it.each(['en', 'zh-CN'] as const)('offers an editable first example on each audience guide in %s', (locale) => {
    for (const slug of ['xgo-from-scratch', 'xgo-for-go-developers']) {
      const page = source.getPage([slug], locale)!;
      const Body = page.data.body;
      const html = renderSite(<Body components={getMDXComponents()} />, page.url);
      expect(html.match(/<textarea\b/g)).toHaveLength(1);
    }
  });

  it.each(['en', 'zh-CN'] as const)('lists all 44 original lessons in order and keeps the tour examples in %s', async (locale) => {
    const index = source.getPage(['tutorials', 'language-tour'], locale)!;
    const files = coverage.projects['goplus/tutorial'].files;
    const lessons = [...new Set(files.map(file => file.siteUrls.find(url => url.startsWith(index.url + '/'))))];
    expect(lessons).toHaveLength(44);
    const urls = flattenTree(getDocsPageTree(locale).children).map(page => page.url);
    expect(urls.filter(url => url.startsWith(index.url + '/'))).toEqual(lessons);
    const Index = index.data.body;
    const html = renderSite(<Index components={getMDXComponents()} />, index.url);
    const links = [...html.matchAll(/<li[^>]*>\s*<a [^>]*href="([^"]+)"/g)].map(match => match[1]);
    expect(links.filter(url => url.startsWith(index.url + '/'))).toEqual(lessons);
    const markdown = await index.data.getText('processed');
    expect(markdown).not.toContain('tutorial.xgo.dev');
    expect(markdown).not.toContain('<div');
    for (const url of lessons) expect(markdown).toContain(`](${url})`);

    const renderLesson = (slug: string) => {
      const page = source.getPage([...index.slugs, slug], locale)!;
      const Body = page.data.body;
      return renderSite(<Body components={getMDXComponents()} />, page.url);
    };
    expect(renderLesson('hello-world').match(/<textarea\b/g)).toHaveLength(4);
    expect(renderLesson('interface-satisfaction')).not.toContain('<textarea');
    expect(renderLesson('interface-values').match(/<textarea\b/g)).toHaveLength(1);
    for (const [slug, term] of [
      ['for', 'for value in names'], ['arrays', 'false'], ['slices', 'a[low:high]'],
      ['for-each', 'foreach'], ['encapsulation', 'protected'], ['interface-satisfaction', 'TVEpisode'],
    ]) {
      expect(renderLesson(slug), slug).toContain(`<code>${term}</code>`);
    }
  });

  it.each(['en', 'zh-CN'] as const)('renders tutorial runners from the authored fences in %s', async (locale) => {
    const page = source.getPage(['tutorials', 'organize-projects'], locale)!;
    const Body = page.data.body;
    const html = renderSite(<Body components={getMDXComponents()} />, page.url);
    expect(html.match(/<textarea\b/g)).toHaveLength(1);
    expect(html).toContain(locale === 'en' ? 'Try this example' : '在线运行示例');
    expect(html).toContain('-- main.xgo --');
    expect(html).toContain('-- greeting.xgo --');
    expect(html).toMatch(/<figcaption[^>]*>main\.xgo<\/figcaption>/);
    expect(html).toMatch(/<figcaption[^>]*>greeting\.xgo<\/figcaption>/);
    const markdown = await page.data.getText('processed');
    expect(markdown).toContain('#!/usr/bin/env -S xgo run');
    expect(markdown).toContain('```xgo');
    expect(markdown).not.toContain('RunnableXGo');
    expect(markdown).not.toContain('-- main.xgo --');
  });

  it.each(['en', 'zh-CN'] as const)('renders only Playground-compatible examples on %s tutorial pages', (locale) => {
    const cases = [
      { slugs: ['tutorials', 'by-example', 'methods-and-packages'], runners: 3, localExample: 'meter/meter.go' },
      { slugs: ['tutorials', 'structs-and-methods'], runners: 3, localExample: 'iterator.xgo' },
      { slugs: ['interoperability', 'go'], runners: 2, localExample: 'greet.xgo' },
    ];
    for (const { slugs, runners, localExample } of cases) {
      const page = source.getPage(slugs, locale)!;
      const Body = page.data.body;
      const html = renderSite(<Body components={getMDXComponents()} />, page.url);
      const editors = html.match(/<textarea\b[^>]*>[\s\S]*?<\/textarea>/g) ?? [];
      expect(editors).toHaveLength(runners);
      expect(html).toContain(localExample);
      expect(editors.every(editor => !editor.includes(localExample))).toBe(true);
    }
  });

  it.each(['en', 'zh-CN'] as const)('places the edit action below the article and its desktop contents in %s', async (locale) => {
    const page = source.getPage(['getting-started', 'installation'], locale)!;
    const html = await renderPage(await DocsPage(pageProps(locale, page.slugs)), page.url, DocsLayout);
    const editHref = `href="https://github.com/goplus/www/edit/master/goplus.org/content/docs/${locale}/(xgo)/getting-started/installation.mdx"`;
    const articleStart = html.indexOf('id="nd-page"');
    const article = html.slice(articleStart, html.indexOf('</article>', articleStart));
    const toc = html.slice(html.indexOf('id="nd-toc"'));
    expect(article.indexOf(editHref)).toBeGreaterThan(article.indexOf('class="doc-sources"'));
    expect(toc.indexOf(editHref)).toBeGreaterThan(toc.indexOf('id="toc-title"'));
    expect(html.split(editHref)).toHaveLength(3);
    expect(article).toContain(locale === 'en' ? '>Edit this page</a>' : '>编辑此页</a>');
    expect(article).toContain(locale === 'en' ? 'Last updated:' : '最后更新：');
  });

  it.each(['en', 'zh-CN'] as const)('puts the blog edit action after the article content in %s', async (locale) => {
    const slug = 'goodbye-printf';
    const page = source.getPage(['blog', slug], locale)!;
    const html = await renderPage(await BlogPage(pageProps(locale, [slug])), page.url, HomeLayout);
    expectSiteFooter(html, locale);
    const editHref = `href="https://github.com/goplus/www/edit/master/goplus.org/content/docs/${locale}/blog/goodbye-printf.mdx"`;
    expect(html.indexOf(editHref)).toBeGreaterThan(html.indexOf('class="doc-sources"'));
    expect(html.split(editHref)).toHaveLength(2);
    expect(html).toContain(locale === 'en' ? '>Edit this page</a>' : '>编辑此页</a>');
    expect(html).toContain(locale === 'en' ? 'Last updated:' : '最后更新：');
  });

  it.each([
    ['en', 'Last updated:', 'Nov 26, 2026', 'Unavailable'],
    ['zh-CN', '最后更新：', '2026年11月26日', '暂无记录'],
  ] as const)('renders the update timestamp and an empty-history label in %s', (locale, label, localDate, empty) => {
    const editUrl = getPageEditUrl('example.mdx');
    const lastModified = new Date('2026-11-26T08:15:42.000Z');
    const html = renderToStaticMarkup(<ContentPageFooter editUrl={editUrl} lastModified={lastModified} locale={locale} />);
    expect(html).toContain(label);
    expect(html).toContain('<time dateTime="2026-11-26T08:15:42.000Z">');
    expect(html).toContain(localDate);
    expect(html).toContain('08:15:42');
    expect(html).toContain('UTC');
    const missing = renderToStaticMarkup(<ContentPageFooter editUrl={editUrl} locale={locale} />);
    expect(missing).toContain(empty);
    expect(missing).not.toContain('<time');
  });

  it('redirects a missing Chinese translation to the English original', async () => {
    const slug = ['tutorials', 'functions'];
    const redirect = { digest: expect.stringContaining('/docs/tutorials/functions?translation=zh-CN') };
    const getPage = source.getPage.bind(source);
    using missingTranslation = vi.spyOn(source, 'getPage').mockImplementation((slugs, options) =>
      options === 'zh-CN' && slugs?.join('/') === slug.join('/') ? undefined : getPage(slugs, options),
    );
    await expect(DocsPage(pageProps('zh-CN', slug))).rejects.toMatchObject(redirect);
    await expect(generateDocsMetadata(pageProps('zh-CN', slug))).rejects.toMatchObject(redirect);

    const html = await renderPage(
      await DocsPage(pageProps('en', slug)),
      '/docs/tutorials/functions',
      DocsLayout,
      new URLSearchParams('translation=zh-CN'),
    );
    expect(html).toContain('此页暂未提供简体中文译文');
    expect(html).toMatch(/href="\/docs\/tutorials\/functions">继续阅读英文原文/);
    expect(html).toMatch(/href="\/zh-CN\/docs">浏览中文文档/);
    expect(missingTranslation).toHaveBeenCalledWith(slug, 'zh-CN');
  });

  it('offers the translation when an old fallback link points to a translated article', async () => {
    const slug = ['getting-started', 'hello-world'];
    const html = await renderPage(
      await DocsPage(pageProps('en', slug)),
      '/docs/getting-started/hello-world',
      DocsLayout,
      new URLSearchParams('translation=zh-CN'),
    );
    expect(html).not.toContain('此页暂未提供简体中文译文');
    expect(html).toContain('阅读本页的简体中文版');
    expect(html).toContain('href="/zh-CN/docs/getting-started/hello-world"');
  });

  it.each(['en', 'zh-CN'] as const)('serves blog articles only under the blog route in %s', async (locale) => {
    const props = pageProps(locale, ['blog', 'goodbye-printf']);
    await expect(DocsPage(props)).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    await expect(generateDocsMetadata(props)).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  });

  it('rejects unknown document pages and metadata with Next.js notFound', async () => {
    const unknownEnglishPage = await DocsPage(pageProps('en', ['missing-page']));
    expect(() => renderToStaticMarkup(unknownEnglishPage)).toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    await expect(generateDocsMetadata(pageProps('en', ['missing-page']))).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    await expect(DocsPage(pageProps('zh-CN', ['missing-page']))).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  });

  it.each(['en', 'zh-CN'] as const)('opens the encoded source file in the website repository for %s', (locale) => {
    expect(getPageGitHubUrl(`${locale}/(xgo)/example #1.mdx`, locale)).toBe(
      `https://github.com/goplus/www/blob/master/goplus.org/content/docs/${locale}/(xgo)/example%20%231.mdx`,
    );
  });

  it('groups the primary source and related files once per pinned revision', () => {
    const records: Record<string, {
      sourcePath: string; sourceRepository?: string; sourceCommit?: string;
      additionalSourcePaths?: string[]; externalSources?: { repository: string; commit: string; path: string }[];
    }> = manifest.pages;
    for (const page of source.getPages()) {
      const locale = page.locale === 'zh-CN' ? 'zh-CN' : 'en';
      const pagePath = page.path.replace(/^(?:en|zh-CN)\//, '');
      const record = records[`content/docs/${locale}/${pagePath}`];
      const repository = record.sourceRepository ?? manifest.sourceRepository;
      const commit = record.sourceCommit ?? manifest.sourceCommit;
      const sources = getPageSources(page.path, locale);
      const expected = [
        ...[record.sourcePath, ...(record.additionalSourcePaths ?? [])].map((path) => ({ repository, commit, path })),
        ...(record.externalSources ?? []),
      ];
      expect(sources.repositories.map((group) => group.revisionUrl)).toEqual([
        ...new Set(expected.map((file) => `https://github.com/${file.repository}/tree/${file.commit}`)),
      ]);
      for (const group of sources.repositories) {
        const paths = expected.filter((file) => file.repository === group.repository && file.commit === group.commit).map((file) => file.path);
        expect(group.files.map((file) => file.path)).toEqual([...new Set(paths)]);
      }
      expect(sources.checkedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
    expect(() => getPageSources('missing.mdx')).toThrow('Missing source record');
  });

  it('preserves the MDX component defaults when a caller overrides one component', () => {
    const CustomLink = () => <span>custom link</span>;
    const defaults = getMDXComponents();
    expect(getMDXComponents({ a: CustomLink })).toEqual({ ...defaults, a: CustomLink });
    expect(useMDXComponents).toBe(getMDXComponents);
    expect(cn('p-2', false, 'font-bold')).toContain('font-bold');
  });
});

describe('actual route responses', () => {
  it('serves an LLM index and full content from the real source collection', async () => {
    const index = await getLlms();
    expect(index.status).toBe(200);
    const indexText = await index.text();
    for (const page of source.getPages()) expect(indexText).toContain(page.url);
    const full = await getFullLlms();
    expect(full.status).toBe(200);
    const fullText = await full.text();
    for (const page of source.getPages()) expect(fullText).toContain(`# ${page.data.title} (${page.url})`);
  });

  it('generates the section downloads advertised in the Markdown index', async () => {
    const index = await (await getLlms()).text();
    const downloads = [...index.matchAll(/\]\(([^)]+\/llms-full\.txt)\)/g)].map((match) => match[1]);
    expect(downloads).toContain('/docs/llms-full.txt');
    expect(downloads).toContain('/zh-CN/docs/llms-full.txt');
    const params = await markdownParams();
    for (const path of downloads) {
      const sections = path.slice(1).split('/');
      expect(params).toContainEqual({ path: sections });
      const response = await getMarkdown(new Request('http://localhost' + path), {
        params: Promise.resolve({ path: sections }),
      });
      expect(response.status, path).toBe(200);
      expect(response.headers.get('Content-Type')).toContain('text/plain');
    }
  });

  it('serves every generated Markdown route and returns 404 for missing content', async () => {
    const params = await markdownParams();
    for (const page of source.getPages()) {
      const param = { path: decodeURI(page.url).slice(1).split('/') };
      param.path[param.path.length - 1] += '.md';
      expect(params).toContainEqual(param);
      const response = await getMarkdown(new Request('http://localhost'), { params: Promise.resolve(param) });
      expect(response.status).toBe(200);
      const markdown = await response.text();
      expect(markdown).toContain(`# ${page.data.title} (${page.url})`);
      const locale = page.locale === 'zh-CN' ? 'zh-CN' : 'en';
      const heading = locale === 'zh-CN' ? '## 本页来源' : '## Sources for this page';
      const sourceSection = markdown.split(`\n${heading}\n`).at(-1);
      expect(markdown).toContain(`\n${heading}\n`);
      const sources = getPageSources(page.path, locale);
      for (const group of sources.repositories) {
        const license = group.licenseUrl ? `[${group.license}](${group.licenseUrl})` : group.license;
        expect(sourceSection, page.url).toContain(`](${group.revisionUrl}) · ${locale === 'zh-CN' ? '许可证：' : 'License: '}${license}`);
      }
      for (const { url } of [...sources.repositories.flatMap(({ files }) => files), ...sources.workflowRuns]) {
        expect(sourceSection, page.url).toContain(`<${url}>`);
      }
    }
    expect((await getMarkdown(new Request('http://localhost'), { params: Promise.resolve({ path: ['docs', 'absent.md'] }) })).status).toBe(404);
    expect((await getMarkdown(new Request('http://localhost'), { params: Promise.resolve({ path: ['zh-CN', 'docs', 'absent.md'] }) })).status).toBe(404);
  });

  it.each(['en', 'zh-CN'])('exports all install commands and directory entries as Markdown in %s', async (locale) => {
    const installation = source.getPage(['getting-started', 'installation'], locale)!;
    const installText = await installation.data.getText('processed');
    for (const command of ['winget install goplus.xgo', 'sudo apt install xgo', 'sudo yum install xgo', 'brew install xgo', './all.bash', 'all.bat']) {
      expect(installText).toContain(command);
    }
    expect(installText).not.toMatch(/<Tabs|<PlatformLogo/);

    const pack = source.getPage(['toolchain', 'pack-project-configuration'], locale)!;
    const packText = await pack.data.getText('processed');
    expect(packText).toContain('assets/\n├── index.json\n└── player/\n    └── index.json');
    expect(packText).not.toContain('<Files');
  });

  it('pre-renders the English Markdown redirect when a translation is missing', async () => {
    // The route snapshots its redirects at import time.
    vi.resetModules();
    const { source: fallbackSource } = await import('@/lib/source');
    const getPage = fallbackSource.getPage.bind(fallbackSource);
    using missingTranslation = vi.spyOn(fallbackSource, 'getPage').mockImplementation((slugs, options) =>
      options === 'zh-CN' && slugs?.join('/') === 'tutorials/functions' ? undefined : getPage(slugs, options),
    );
    const { GET, generateStaticParams } = await import('@/app/llms.mdx/[...path]/route');
    const path = ['zh-CN', 'docs', 'tutorials', 'functions.md'];
    expect(await generateStaticParams()).toContainEqual({ path });
    const response = await GET(new Request('http://localhost'), { params: Promise.resolve({ path }) });
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/docs/tutorials/functions.md');
    expect(missingTranslation).toHaveBeenCalledWith(['tutorials', 'functions'], 'zh-CN');
  });

  it('filters the actual documentation search index by language', async () => {
    const english = await getSearch(new Request('http://localhost/api/search?query=control+flow'));
    expect(english.status).toBe(200);
    const englishResults = await english.json();
    expect(englishResults.length).toBeGreaterThan(0);
    expect(englishResults).toContainEqual(expect.objectContaining({ url: '/docs/tutorials/control-flow' }));
    expect(englishResults.every((result: { url: string }) => /^\/(?:docs|blog)(?:\/|#|$)/.test(result.url))).toBe(true);
    const blog = await getSearch(new Request('http://localhost/api/search?query=Goodbye+printf'));
    expect(await blog.json()).toContainEqual(expect.objectContaining({ url: '/blog/goodbye-printf' }));

    const chinese = await getSearch(new Request('http://localhost/api/search?query=%E7%AC%AC%E4%B8%80%E4%B8%AA&locale=zh-CN'));
    expect(chinese.status).toBe(200);
    const chineseResults = await chinese.json();
    expect(chineseResults.length).toBeGreaterThan(0);
    expect(chineseResults.every((result: { url: string }) => /^\/zh-CN\/(?:docs|blog)(?:\/|#|$)/.test(result.url))).toBe(true);

    const projects = await getSearch(new Request('http://localhost/api/search?query=LLGo'));
    expect(await projects.json()).toContainEqual(expect.objectContaining({ url: '/docs/llgo' }));
    const unmatched = await getSearch(new Request('http://localhost/api/search?query=zzzxgononexistent987654321'));
    expect(await unmatched.json()).toEqual([]);
  }, 30_000);

  it('generates localized image paths for all real pages and rejects unknown pages', async () => {
    expect(englishImageParams()).toEqual(source.getPages('en').map((page) => ({ slug: [...page.slugs, 'image.png'] })));
    expect(chineseImageParams()).toEqual(source.getPages('zh-CN').map((page) => ({ lang: 'zh-CN', slug: [...page.slugs, 'image.png'] })));
    await expect(getEnglishImage(new Request('http://localhost'), { params: Promise.resolve({ slug: ['absent', 'image.png'] }) })).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
    await expect(getChineseImage(new Request('http://localhost'), { params: Promise.resolve({ lang: 'zh-CN', slug: ['absent', 'image.png'] }) })).rejects.toThrow('NEXT_HTTP_ERROR_FALLBACK;404');
  });
});

describe('request negotiation', () => {
  it('rewrites Markdown requests to the export for the requested language', () => {
    const response = proxy(new NextRequest('http://localhost/docs/tutorials/functions', { headers: { Accept: 'text/markdown' } }));
    expect(response.headers.get('x-middleware-rewrite')).toBe('http://localhost/llms.mdx/docs/tutorials/functions.md');

    const chinese = proxy(new NextRequest('http://localhost/zh-CN/docs/getting-started/hello-world', { headers: { Accept: 'text/markdown' } }));
    expect(chinese.headers.get('x-middleware-rewrite')).toBe('http://localhost/llms.mdx/zh-CN/docs/getting-started/hello-world.md');

    const english = proxy(new NextRequest('http://localhost/en/docs/getting-started/hello-world', { headers: { Accept: 'text/markdown' } }));
    expect(english.headers.get('x-middleware-rewrite')).toBe('http://localhost/llms.mdx/docs/getting-started/hello-world.md');

    const blog = proxy(new NextRequest('http://localhost/blog/goodbye-printf', { headers: { Accept: 'text/markdown' } }));
    expect(blog.headers.get('x-middleware-rewrite')).toBe('http://localhost/llms.mdx/blog/goodbye-printf.md');
  });

  it.each([
    ['/docs/tutorials/functions', 'text/html', '/en/docs/tutorials/functions'],
    ['/?ref=docs', 'text/html', '/en?ref=docs'],
    ['/', 'text/markdown', '/en'],
  ])('rewrites %s requested as %s to the default language route', (pathname, accept, target) => {
    const response = proxy(new NextRequest(`http://localhost${pathname}`, { headers: { Accept: accept } }));
    expect(response.headers.get('x-middleware-rewrite')).toBe(`http://localhost${target}`);
  });

  it.each([
    '/docs/tutorials/functions.md',
    '/docs/tutorials/functions.txt',
    '/en/docs/tutorials/functions.md',
    '/zh-CN/docs/getting-started/hello-world.md',
  ])('skips language negotiation for explicit Markdown route %s', (url) => {
    expect(unstable_doesMiddlewareMatch({ config: proxyConfig, url })).toBe(false);
  });
});
