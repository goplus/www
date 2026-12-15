import type { ChangelogEntry } from '@fumadocs/changelog';
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import type { Definition, Image, Link, RootContent } from 'mdast';
import { remark } from 'remark';
import { SKIP, visit } from 'unist-util-visit';

const markdown = remark().use(remarkGfm);
const safeProtocols = new Set(['http:', 'https:', 'mailto:']);
const exportsByEntry = new WeakMap<ChangelogEntry, { project: string; text: string }>();

export function releaseNoteHref(href: string, project: string, entry: ChangelogEntry): string | null {
  if (!href) return null;
  const base = href.startsWith('#') ? entry.url : `https://github.com/${project}/blob/${encodeURIComponent(entry.id)}/`;
  const url = URL.parse(href, base);
  if (!url || !safeProtocols.has(url.protocol)) return null;
  return /^[a-z][a-z\d+.-]*:/i.test(href) ? href : url.href;
}

export function releaseNoteMarkdown(project: string, entry: ChangelogEntry) {
  const cached = exportsByEntry.get(entry);
  if (cached?.project === project) return cached.text;

  const source = entry.content ?? '';
  const tree = markdown.parse(source);
  const definitions = new Map<string, Definition>();
  const replacements = new Map<RootContent, RootContent[]>();
  visit(tree, 'definition', (node) => {
    if (!definitions.has(node.identifier)) definitions.set(node.identifier, node);
  });

  visit(tree, (node, index, parent) => {
    if ((node.type === 'linkReference' || node.type === 'imageReference') && parent && index !== undefined) {
      const definition = definitions.get(node.identifier);
      if (!definition) return;
      replacements.set(definition, []);
      const { url, title } = definition;
      const inline: Link | Image = node.type === 'linkReference'
        ? { type: 'link', children: node.children, url, title }
        : { type: 'image', alt: node.alt, url, title };
      inline.position = node.position;
      node = parent.children[index] = inline;
      replacements.set(node, [node]);
    }
    if (node.type !== 'link') return;
    const href = releaseNoteHref(node.url, project, entry);
    if (href === null) {
      replacements.set(node, node.children);
    } else if (href !== node.url) {
      node.url = href;
      replacements.set(node, [node]);
    }
  });

  let result = '';
  let offset = 0;
  visit(tree, (node) => {
    if (node.type === 'root') return;
    const children = replacements.get(node);
    if (!children) return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    result += source.slice(offset, start);
    if (children.length) result += markdown.stringify({ type: 'root', children }).trimEnd();
    offset = end;
    return SKIP;
  });
  const text = result + source.slice(offset);
  exportsByEntry.set(entry, { project, text });
  return text;
}
