import { homePaths, siteOrigin } from '@/lib/shared';
import type { MetadataRoute } from 'next';
import { source } from '@/lib/source';
import { releasePageUrl } from '@/lib/changelog-page';
import { ecosystemRepositories, repositoryKey, snapshotPageCount } from '@/lib/ecosystem-changelog';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = source.getPages().map((page) => ({
    url: new URL(page.url, siteOrigin).href,
    ...(page.data.lastModified ? { lastModified: page.data.lastModified } : {}),
    changeFrequency: 'weekly' as const,
    priority: 0.8,
  }));
  const changelog = ecosystemRepositories.flatMap((repository) => {
    const project = repositoryKey(repository);
    return Array.from({ length: snapshotPageCount(project) }, (_, index) =>
      [false, true].map((chinese) => ({
        url: new URL(releasePageUrl(chinese, project, index + 1), siteOrigin).href,
        changeFrequency: 'daily' as const,
        priority: 0.5,
      })),
    ).flat();
  });

  return [
    ...Object.values(homePaths).map((path) => ({
      url: new URL(path, siteOrigin).href, changeFrequency: 'weekly' as const, priority: 1,
    })),
    ...pages,
    ...changelog,
  ];
}
