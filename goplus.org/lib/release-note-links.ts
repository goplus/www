import type { ChangelogEntry } from '@fumadocs/changelog';
import { remarkGfm } from 'fumadocs-core/mdx-plugins/remark-gfm';
import type { Definition, Image, Link, RootContent } from 'mdast';
import { remark } from 'remark';
import { SKIP, visit } from 'unist-util-visit';

const markdown = remark().use(remarkGfm);

export function releaseNoteHref(href: string, project: string, entry: ChangelogEntry) {
  if (!href || /^[a-z][a-z\d+.-]*:/i.test(href)) return href;
  const base = href.startsWith('#') ? entry.url : `https://github.com/${project}/blob/${encodeURIComponent(entry.id)}/`;
  return URL.parse(href, base)?.href ?? href;
}

export function releaseNoteMarkdown(source: string, project: string, entry: ChangelogEntry) {
  const tree = markdown.parse(source);
  const definitions = new Map<string, Definition>();
  const usedDefinitions = new Set<string>();
  const changed = new Set<RootContent>();
  visit(tree, 'definition', (node) => {
    if (!definitions.has(node.identifier)) definitions.set(node.identifier, node);
  });

  visit(tree, (node, index, parent) => {
    if ((node.type === 'linkReference' || node.type === 'imageReference') && parent && index !== undefined) {
      const definition = definitions.get(node.identifier);
      if (!definition) return;
      usedDefinitions.add(node.identifier);
      const { url, title } = definition;
      const inline: Link | Image = node.type === 'linkReference'
        ? { type: 'link', children: node.children, url, title }
        : { type: 'image', alt: node.alt, url, title };
      inline.position = node.position;
      parent.children[index] = inline;
      changed.add(inline);
      return SKIP;
    }
  });

  for (const identifier of usedDefinitions) {
    const definition = definitions.get(identifier);
    if (definition) changed.add(definition);
  }

  visit(tree, 'link', (node) => {
    const href = releaseNoteHref(node.url, project, entry);
    if (href === node.url) return;
    node.url = href;
    changed.add(node);
  });

  let result = '';
  let offset = 0;
  visit(tree, (node) => {
    if (node.type === 'root' || !changed.has(node)) return;
    const start = node.position?.start.offset;
    const end = node.position?.end.offset;
    if (start === undefined || end === undefined) return;
    result += source.slice(offset, start);
    if (node.type !== 'definition') result += markdown.stringify({ type: 'root', children: [node] }).trimEnd();
    offset = end;
    return SKIP;
  });
  return result + source.slice(offset);
}
