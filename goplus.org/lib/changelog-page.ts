import { defaultProject, ecosystemRepositories, getProjectReleases, releasePageSize, repositoryKey, type EcosystemRepository } from './ecosystem-changelog';

export function resolveReleasePage(segments: string[], project?: string | string[]) {
  const keys = typeof project === 'string' ? [project] : project ?? [];
  const rawPage = segments[0] ?? '1';
  const page = Number(rawPage);
  if (segments.length > 1 || keys.length > 1 || !/^[1-9]\d*$/.test(rawPage) || !Number.isSafeInteger(page)) return;

  const key = keys[0] || defaultProject;
  const repository = ecosystemRepositories.find((item) => repositoryKey(item) === key);
  if (repository) return { page, repository };
}

export function releasePageUrl(chinese: boolean, project: string, page = 1, format: 'html' | 'md' = 'html') {
  const base = chinese ? '/zh-CN/changelog' : '/changelog';
  const path = page === 1 ? base : `${base}/${page}`;
  return path + (format === 'md' ? '.md' : '') + (project === defaultProject ? '' : `?project=${project}`);
}

export function projectDocumentation(repository: EcosystemRepository, chinese: boolean, format: 'html' | 'md' = 'html') {
  if (!repository.docsPath) return;
  const path = (chinese ? '/zh-CN' : '') + repository.docsPath;
  const section = repository.docsSection?.[chinese ? 'zh-CN' : 'en'];
  return {
    href: path + (format === 'md' ? '.md' : '') + (section ? '#' + section : ''),
    label: chinese ? `${repository.name} 文档` : `${repository.name} documentation`,
  };
}

export async function getReleasePage(repository: EcosystemRepository, page: number) {
  const { entries, failed } = await getProjectReleases(repository);
  const end = page * releasePageSize;
  const releases = entries.slice(end - releasePageSize, end);
  if (!releases.length && page > 1 && !(failed && page === 2)) return;
  return { releases, failed, hasOlder: end < entries.length };
}
