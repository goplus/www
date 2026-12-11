import { getReleasePage, projectDocumentation, releasePageUrl, resolveReleasePage } from '@/lib/changelog-page';
import { rankedRepositories, repositoryKey } from '@/lib/ecosystem-changelog';
import { releaseNoteMarkdown } from '@/lib/release-note-links';

export async function GET(request: Request, { params }: RouteContext<'/api/release-markdown/[lang]/[page]'>) {
  const { lang, page } = await params;
  const selection = resolveReleasePage([page], new URL(request.url).searchParams.getAll('project'));
  if (!selection || !['en', 'zh-CN'].includes(lang)) return new Response(null, { status: 404 });
  const { repository, page: number } = selection;
  const history = await getReleasePage(repository, number);
  if (!history) return new Response(null, { status: 404 });
  const { releases, failed, hasOlder } = history;
  const chinese = lang === 'zh-CN';
  const href = (project: string, n = 1) => releasePageUrl(chinese, project, n, 'md');
  const key = repositoryKey(repository);
  const docs = projectDocumentation(repository, chinese, 'md');
  const sections = [
    chinese ? `# ${repository.name} 版本发布` : `# ${repository.name} release notes`,
    repository.description[chinese ? 'zh-CN' : 'en'],
  ];
  if (docs) sections.push(`[${docs.label}](${docs.href})`);
  sections.push(`[GitHub Releases](https://github.com/${key}/releases)`);
  if (failed) sections.push(chinese ? '尚未获取完整的发布记录，以下为可用的缓存。' : 'The latest refresh is incomplete. Showing cached releases.');
  if (!releases.length) {
    sections.push(failed
      ? (chinese ? '此页暂无缓存。' : 'No cached releases on this page.')
      : (chinese ? '暂无正式发布。' : 'No stable releases yet.'));
  }
  for (const entry of releases) {
    sections.push(`## ${entry.id}`, entry.date.toISOString());
    if (entry.url) sections.push(`[GitHub Release](${entry.url})`);
    if (entry.title !== entry.id) sections.push(entry.title);
    if (entry.content) sections.push(releaseNoteMarkdown(entry.content, key, entry));
  }
  if (number > 1) sections.push(`[${chinese ? '较新版本' : 'Newer releases'}](${href(key, number - 1)})`);
  if (hasOlder) sections.push(`[${chinese ? '较早版本' : 'Older releases'}](${href(key, number + 1)})`);
  const directory = rankedRepositories().map((item) => `- [${item.name}](${href(repositoryKey(item))})`);
  sections.push(chinese ? '## 生态项目' : '## Ecosystem projects', directory.join('\n'));
  return new Response(sections.join('\n\n') + '\n', {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Language': lang },
  });
}
