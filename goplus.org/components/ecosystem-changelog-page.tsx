import Link from 'fumadocs-core/link';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import { getReleasePage, projectDocumentation, releasePageUrl } from '@/lib/changelog-page';
import { featuredProjectCount, rankedRepositories, repositoryKey, type EcosystemRepository } from '@/lib/ecosystem-changelog';
import { ChangelogTimeline } from './ecosystem-changelog';
import { ProjectDirectory } from './changelog-project-picker';

export async function EcosystemChangelogPage({ chinese, page, repository }: {
  chinese: boolean;
  page: number;
  repository: EcosystemRepository;
}) {
  const history = await getReleasePage(repository, page);
  if (!history) notFound();
  const { releases, failed, hasOlder } = history;

  const current = repositoryKey(repository);
  const docs = projectDocumentation(repository, chinese);
  const projects = rankedRepositories().map((item) => {
    const key = repositoryKey(item);
    return { name: item.name, href: releasePageUrl(chinese, key), current: key === current };
  });
  const title = chinese ? `${repository.name} 版本发布` : `${repository.name} release notes`;

  return (
    <div id="main-content" tabIndex={-1} className="release-reader mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
      <header className="mb-8 flex flex-wrap items-baseline gap-x-5 gap-y-2 sm:grid sm:grid-cols-[minmax(0,1fr)_auto]">
        <h1 className="basis-full text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h1>
        <p className="max-w-2xl basis-full text-base leading-relaxed text-fd-muted-foreground sm:col-span-full sm:text-lg">
          {repository.description[chinese ? 'zh-CN' : 'en']}
        </p>
        {docs && (
          <Link href={docs.href} className="inline-flex w-fit items-center gap-1 text-sm font-medium text-fd-primary hover:underline">
            {docs.label}<ArrowRight aria-hidden className="size-3.5" />
          </Link>
        )}
        <Link href={`https://github.com/${current}/releases`} className="inline-flex items-center gap-1 font-mono text-xs text-fd-muted-foreground hover:underline sm:col-start-2 sm:row-start-1">
          {current}<ArrowUpRight aria-hidden className="size-3.5" />
        </Link>
      </header>
      <div className="grid items-start gap-5 md:grid-cols-[13rem_minmax(0,1fr)] md:gap-8 lg:gap-12">
        <ProjectDirectory projects={projects} chinese={chinese} featuredProjectCount={featuredProjectCount} />
        <div className="min-w-0">
          {failed && <p className="mb-4 text-sm text-fd-muted-foreground">{chinese
            ? '尚未获取完整的发布记录，当前显示可用的缓存。'
            : 'The latest refresh is incomplete. Showing cached release history.'}</p>}
          {releases.length ? <ChangelogTimeline key={current + page} entries={releases} project={current} chinese={chinese} /> :
            <p className="border-t py-5 text-sm">{failed
              ? (chinese ? '此页暂无缓存，请查看上方的 GitHub 发布页。' : 'No cached releases on this page. See the GitHub releases above.')
              : (chinese ? '暂无正式发布。' : 'No stable releases yet.')}</p>}
          {(page > 1 || hasOlder) && (
            <nav aria-label={chinese ? '版本分页' : 'Release pages'} className="mt-6 flex justify-between text-sm text-fd-primary">
              {page > 1 && <Link href={releasePageUrl(chinese, current, page - 1)}>{chinese ? '← 较新版本' : '← Newer releases'}</Link>}
              {hasOlder && <Link className="ms-auto" href={releasePageUrl(chinese, current, page + 1)}>{chinese ? '较早版本 →' : 'Older releases →'}</Link>}
            </nav>
          )}
        </div>
      </div>
    </div>
  );
}
