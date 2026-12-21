import { DocumentationPage, documentationMetadata } from '@/components/docs-page';
import { getDocsPages, resolveChineseDocs } from '@/lib/source';
import { notFound, redirect } from 'next/navigation';

type Locale = 'en' | 'zh-CN';
function getLocale(value?: string): Locale { if (value === 'zh-CN') return 'zh-CN'; if (!value || value === 'en') return 'en'; notFound(); }
function translatedPage(slug?: string[]) {
  const { page, redirectTo } = resolveChineseDocs(slug);
  if (page) return page;
  if (redirectTo) redirect(redirectTo.locale === 'en' ? redirectTo.url + '?translation=zh-CN' : redirectTo.url);
  notFound();
}
type DocsParams = Promise<{ lang?: string; slug?: string[] }>;

async function resolveDocsParams(params: DocsParams) {
  const { slug, lang } = await params;
  if (slug?.[0] === 'blog') notFound();
  const locale = getLocale(lang);
  const page = locale === 'zh-CN' ? translatedPage(slug) : undefined;
  return { slug: page?.slugs ?? slug, locale };
}

export default async function Page({ params }: { params: DocsParams }) {
  return <DocumentationPage {...await resolveDocsParams(params)} />;
}
export function generateStaticParams() { return getDocsPages().map((page) => ({ lang: page.locale, slug: page.slugs })); }
export async function generateMetadata({ params }: { params: DocsParams }) {
  const { slug, locale } = await resolveDocsParams(params);
  return documentationMetadata(slug, locale);
}
