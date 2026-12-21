import { NextFetchEvent, NextRequest, NextResponse } from 'next/server';
import { isMarkdownPreferred, rewritePath } from 'fumadocs-core/negotiation';
import { createI18nMiddleware } from 'fumadocs-core/i18n/middleware';
import { blogRoute, docsRoute, i18n } from '@/lib/shared';

const markdownRoutes = [
  [docsRoute, docsRoute],
  [`/en${docsRoute}`, docsRoute],
  [`/zh-CN${docsRoute}`, `/zh-CN${docsRoute}`],
  [blogRoute, blogRoute],
  [`/en${blogRoute}`, blogRoute],
  [`/zh-CN${blogRoute}`, `/zh-CN${blogRoute}`],
].map(([route, target]) => rewritePath(`${route}{/*path}`, `/llms.mdx${target}{/*path}.md`));
const handleI18n = createI18nMiddleware({
  ...i18n,
  format: (locale, pathname) => pathname === '/' ? `/${locale}` : `/${locale}${pathname}`,
});

export default function proxy(request: NextRequest, event?: NextFetchEvent) {
  const { pathname } = request.nextUrl;
  if (isMarkdownPreferred(request) && !/\.(md|txt)$/.test(pathname)) {
    const release = pathname.match(/^\/(?:(en|zh-CN)\/)?changelog(?:\/([1-9]\d*))?\/?$/);
    if (release) {
      const url = request.nextUrl.clone();
      url.pathname = '/api/release-markdown/' + (release[1] ?? 'en') + '/' + (release[2] ?? '1');
      return NextResponse.rewrite(url);
    }
    for (const { rewrite } of markdownRoutes) {
      const result = rewrite(pathname);
      if (result) return NextResponse.rewrite(new URL(result, request.nextUrl));
    }
  }
  if (pathname === '/en' || pathname.startsWith('/en/')) return NextResponse.next();
  return handleI18n(request, event as NextFetchEvent) as NextResponse;
}

export const config = {
  matcher: ['/((?!api|_next|llms|og|.*\\..*).*)'],
};
