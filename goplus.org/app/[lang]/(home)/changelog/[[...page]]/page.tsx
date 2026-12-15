import { notFound } from 'next/navigation';
import { EcosystemChangelogPage } from '@/components/ecosystem-changelog-page';
import { releasePageUrl, resolveReleasePage } from '@/lib/changelog-page';
import { repositoryKey } from '@/lib/ecosystem-changelog';

export const revalidate = 0;

interface Props {
  params: Promise<{ lang?: string; page?: string[] }>;
  searchParams: Promise<{ project?: string | string[] }>;
}

async function readPage({ params, searchParams }: Props) {
  const [{ lang, page: segments = [] }, { project }] = await Promise.all([params, searchParams]);
  const selection = resolveReleasePage(segments, project);
  if (!selection) notFound();
  return { chinese: lang === 'zh-CN', ...selection };
}

export default async function Page(props: Props) {
  return <EcosystemChangelogPage {...await readPage(props)} />;
}

export async function generateMetadata(props: Props) {
  const { chinese, repository, page } = await readPage(props);
  const project = repositoryKey(repository);
  return {
    title: chinese ? `${repository.name} 版本发布` : `${repository.name} release notes`,
    description: repository.description[chinese ? 'zh-CN' : 'en'],
    alternates: {
      canonical: releasePageUrl(chinese, project, page),
      types: { 'text/markdown': releasePageUrl(chinese, project, page, 'md') },
    },
  };
}
