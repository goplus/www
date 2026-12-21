import manifest from '@/content/sources.json';

type PageSource = {
  sourcePath: string;
  sourceRepository?: string;
  additionalSourcePaths?: string[];
  sourceCommit?: string;
  sourceCheckedAt?: string;
  workflowRuns?: string[];
  externalSources?: { repository: string; commit: string; path: string }[];
};

type SourceLicense = {
  name: string;
  path: string;
  'zh-CN'?: string;
};

const pages: Record<string, PageSource> = manifest.pages;
const sourceLicenses: Record<string, SourceLicense | null> = manifest.sourceLicenses;
export const upstreamUrl = `https://github.com/${manifest.sourceRepository}`;
export const siteRepository = { owner: 'goplus', repo: 'www', branch: 'master' } as const;
export const siteRepositoryUrl = `https://github.com/${siteRepository.owner}/${siteRepository.repo}`;

function getSitePageUrl(operation: 'edit' | 'blob', pagePath: string, locale: 'en' | 'zh-CN' = 'en') {
  pagePath = pagePath.replace(/^(?:en|zh-CN)\//, '');
  const path = pagePath.split('/').map(encodeURIComponent).join('/');
  return `${siteRepositoryUrl}/${operation}/${siteRepository.branch}/goplus.org/content/docs/${locale}/${path}`;
}

export function getPageEditUrl(pagePath: string, locale: 'en' | 'zh-CN' = 'en') {
  return getSitePageUrl('edit', pagePath, locale);
}

export function getPageGitHubUrl(pagePath: string, locale: 'en' | 'zh-CN' = 'en') {
  return getSitePageUrl('blob', pagePath, locale);
}

export function getPageSources(pagePath: string, locale: 'en' | 'zh-CN' = 'en') {
  pagePath = pagePath.replace(/^(?:en|zh-CN)\//, '');
  const record = pages[`content/docs/${locale}/${pagePath}`] ?? pages[`content/docs/${pagePath}`];
  if (!record) throw new Error(`Missing source record for ${pagePath}`);

  const primary = {
    repository: record.sourceRepository ?? manifest.sourceRepository,
    commit: record.sourceCommit ?? manifest.sourceCommit,
  };
  const files = [
    ...[record.sourcePath, ...(record.additionalSourcePaths ?? [])].map((path) => ({ ...primary, path })),
    ...(record.externalSources ?? []),
  ];
  const groups = Object.groupBy(files, ({ repository, commit }) => `${repository}@${commit}`);
  const repositories = Object.entries(groups).map(([revision, entries]) => {
    const [{ repository, commit }] = entries!;
    const revisionUrl = `https://github.com/${repository}/tree/${commit}`;
    const fileUrl = (path: string) => `https://github.com/${repository}/blob/${commit}/${path.split('/').map(encodeURIComponent).join('/')}`;
    const license = sourceLicenses[revision];
    if (license === undefined) throw new Error(`Missing license record for ${revision}`);
    return {
      repository,
      commit,
      revisionUrl,
      license: license
        ? (locale === 'zh-CN' && license['zh-CN']) || license.name
        : locale === 'zh-CN' ? '未声明仓库许可证' : 'No repository license declared',
      licenseUrl: license ? fileUrl(license.path) : undefined,
      files: [...new Set(entries!.map(({ path }) => path))].map((path) => ({ path, url: fileUrl(path) })),
    };
  });
  return {
    repositories,
    checkedAt: record.sourceCheckedAt ?? manifest.sourceCheckedAt,
    workflowRuns: [...new Set(record.workflowRuns)].map((url) => ({ label: new URL(url).pathname.slice(1), url })),
  };
}
