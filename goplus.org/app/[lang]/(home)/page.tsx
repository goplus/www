import './home.css';
import type { Metadata } from 'next';
import { HomeLanding } from '@/components/home-landing';
import { HomeSections } from '@/components/home-sections';
import { getPageImageUrl, homePaths } from '@/lib/shared';

type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const lang = (await params).lang === 'zh-CN' ? 'zh-CN' : 'en';
  const title = lang === 'zh-CN' ? 'XGo 编程语言' : 'The XGo Programming Language';
  const description = lang === 'zh-CN'
    ? '在浏览器里运行 XGo 示例，对照 Go 写法，了解如何在同一个包中使用两种语言。'
    : 'Run XGo in your browser, compare it with Go, and see how both languages work in one package.';
  const images = [getPageImageUrl({ slugs: [], locale: lang }).url];
  return {
    title: { absolute: title }, description,
    alternates: { canonical: homePaths[lang], languages: homePaths },
    openGraph: { type: 'website', url: homePaths[lang], title, description, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export function generateStaticParams() {
  return Object.keys(homePaths).map(lang => ({ lang }));
}

export default async function HomePage({ params }: Props) {
  const lang = (await params).lang === 'zh-CN' ? 'zh-CN' : 'en';
  const docs = (lang === 'zh-CN' ? '/zh-CN' : '') + '/docs';
  return (
    <div id="main-content" className="home-shell" tabIndex={-1}>
      <HomeLanding locale={lang} docs={docs} />
      <HomeSections locale={lang} docs={docs} />
    </div>
  );
}
