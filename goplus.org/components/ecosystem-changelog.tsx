import type { ChangelogEntry } from '@fumadocs/changelog';
import { toJsx } from 'fumadocs-core/utils/hast-to-jsx';
import Link from 'fumadocs-core/link';
import { rehypeCode } from 'fumadocs-core/mdx-plugins/rehype-code';
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import { Accordion, Accordions } from 'fumadocs-ui/components/accordion';
import defaultMdxComponents from 'fumadocs-ui/mdx';
import type { Root } from 'hast';
import { type ComponentProps, Suspense } from 'react';
import { remark } from 'remark';
import remarkRehype from 'remark-rehype';
import { releaseNoteHref } from '@/lib/release-note-links';

const processor = remark().use(remarkGfm).use(remarkRehype)
  .use(rehypeCode, { fallbackLanguage: 'plaintext', tab: false });
const highlighted = new WeakMap<ChangelogEntry, Root>();

function linkLabel(url: URL, project: string, chinese: boolean) {
  const [owner, repo, kind, ref] = url.pathname.split('/').slice(1);
  const name = [owner, repo].filter(Boolean).join('/');
  if (url.hostname !== 'github.com') return [url.hostname, url.pathname.split('/').filter(Boolean).at(-1)].filter(Boolean).join(' · ');
  const prefix = name === project ? '' : name + ' ';
  if (kind === 'pull') return `${prefix}PR #${ref}`;
  if (kind === 'issues' && ref) return `${prefix}Issue #${ref}`;
  if (kind === 'compare') return prefix + (chinese ? '比较改动' : 'Compare changes');
  if (kind === 'commit' && ref) return prefix + ref.slice(0, 7);
  return [name || 'GitHub', kind && url.pathname.split('/').filter(Boolean).at(-1)].filter(Boolean).join(' · ');
}

type NoteProps = { entry: ChangelogEntry; project: string; chinese: boolean };

async function NoteBody({ entry, project, chinese }: NoteProps) {
  let tree = highlighted.get(entry);
  if (!tree) {
    tree = await processor.run(processor.parse(entry.content));
    highlighted.set(entry, tree);
  }
  function NoteLink({ href, children, ...props }: ComponentProps<typeof Link>) {
    if (!href) return <>{children}</>;
    const bare = typeof children === 'string' && (children === href || `http://${children}` === href);
    const url = bare ? URL.parse(href) : null;
    const resolved = releaseNoteHref(href, project, entry);
    if (!resolved) return <>{children}</>;
    return <Link {...props} href={resolved}>
      {url && /^https?:$/.test(url.protocol) ? linkLabel(url, project, chinese) : children}
    </Link>;
  }
  return toJsx(tree, { components: { ...defaultMdxComponents, a: NoteLink, img: 'img' } });
}

export function ReleaseNotes({ entry, project, chinese }: NoteProps) {
  return (
    <div className="release-notes">
      {entry.title !== entry.id && <p className="mb-2 font-semibold">{entry.title}</p>}
      {entry.content && <div className="prose prose-sm">
        <Suspense><NoteBody entry={entry} project={project} chinese={chinese} /></Suspense>
      </div>}
      {entry.url && <Link className="mt-3 inline-block text-xs text-fd-primary underline" href={entry.url}>
        {chinese ? '在 GitHub 查看此版本' : 'View release on GitHub'} ↗
      </Link>}
    </div>
  );
}

export function ChangelogTimeline({ entries, chinese, project }: {
  entries: ChangelogEntry[];
  chinese: boolean;
  project: string;
}) {
  const day = new Intl.DateTimeFormat(chinese ? 'zh-CN' : 'en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const years = Map.groupBy(entries, (entry) => entry.date.getUTCFullYear());

  return Array.from(years, ([year, releases]) => (
    <section key={year} className="release-year grid border-t sm:grid-cols-[3.5rem_minmax(0,1fr)]">
      <h2 className="pt-3 font-mono text-sm font-medium text-fd-muted-foreground">{year}</h2>
      <Accordions multiple className="min-w-0 rounded-none border-0 bg-transparent text-fd-foreground">
        {releases.map((entry) => (
          <Accordion key={entry.id} id={`${project}@${entry.id}`} value={entry.id}
            title={<><span className="min-w-0 font-mono font-semibold wrap-anywhere">{entry.id}</span>
              <time className="ms-auto shrink-0 text-xs font-normal text-fd-muted-foreground tabular-nums" dateTime={entry.date.toISOString()}>{day.format(entry.date)}</time></>}>
            <ReleaseNotes entry={entry} project={project} chinese={chinese} />
          </Accordion>
        ))}
      </Accordions>
    </section>
  ));
}
