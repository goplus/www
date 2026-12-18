import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import GithubSlugger from 'github-slugger';
import { parseDocument } from 'yaml';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkMdx from 'remark-mdx';
import { getSlugs } from 'fumadocs-core/source';

const processor = unified().use(remarkParse).use(remarkMdx);
const languages = new Set(['go', 'xgo', 'bash', 'sh', 'powershell', 'bat', 'text', 'console', 'files', 'json', 'yaml', 'toml', 'ini', 'diff', 'md', 'mdx', 'html', 'js', 'javascript', 'ts', 'typescript', 'tsx', 'python', 'c', 'cpp']);
const changelogPathPattern = /^\/(?:en\/|zh-CN\/)?changelog(?:\/[1-9]\d*)?$/;

export function collectNodes(node, predicate) {
  const nodes = predicate(node) ? [node] : [];
  for (const child of node.children ?? []) nodes.push(...collectNodes(child, predicate));
  return nodes;
}

export function readPage(file) {
  const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
  const match = text.match(/^---\n([\s\S]*?)\n---(?:\n|$)/);
  if (!match) throw new Error('missing YAML frontmatter');
  const yaml = parseDocument(match[1], { uniqueKeys: true });
  if (yaml.errors.length) throw new Error(`invalid frontmatter: ${yaml.errors[0].message}`);
  const body = text.slice(match[0].length);
  return { text, body, frontmatter: yaml.toJS(), tree: processor.parse(body) };
}

function listFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(directory, entry.name);
    return entry.isDirectory() ? listFiles(file) : [file];
  }).sort();
}

function pageUrl(file) {
  const { slug, locale } = pageIdentity(file);
  const pathname = getSlugs(`${slug}.mdx`).join('/');
  const base = pathname === 'blog' || pathname.startsWith('blog/') ? '' : '/docs';
  return `${locale === 'en' ? '' : `/${locale}`}${base}${pathname ? `/${pathname}` : ''}`;
}

function pageIdentity(file) {
  let name = file.replaceAll(path.sep, '/').replace(/\.(mdx?|json)$/, '');
  const contentIndex = name.lastIndexOf('/content/docs/');
  if (contentIndex >= 0) name = name.slice(contentIndex + '/content/docs/'.length);
  const segments = name.split('/');
  const directoryLocale = segments[0] === 'en' || segments[0] === 'zh-CN' ? segments.shift() : undefined;
  const legacyLocale = name.match(/\.(en|zh-CN)$/)?.[1];
  const locale = directoryLocale ?? legacyLocale ?? 'en';
  if (!directoryLocale && legacyLocale) segments[segments.length - 1] = segments.at(-1).replace(/\.(en|zh-CN)$/, '');
  return { slug: segments.join('/'), locale };
}

function nodeText(node) {
  return node.value ?? (node.children ?? []).map(nodeText).join('');
}

function validDate(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function validSourcePath(value) {
  return typeof value === 'string' && value.length > 0 && !value.startsWith('/') &&
    !value.includes('\\') && !value.split('/').includes('..');
}

function checkFences(body, report) {
  let open;
  for (const [index, line] of body.split('\n').entries()) {
    const fence = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!fence) continue;
    if (!open) {
      open = { marker: fence[1], line: index + 1 };
      const language = fence[2].trim().split(/\s/)[0];
      if (!language) report(`code fence on body line ${index + 1} is missing a language`);
      else if (!languages.has(language)) report(`unsupported code language ${language}`);
    } else if (fence[1][0] === open.marker[0] && fence[1].length >= open.marker.length && !fence[2].trim()) {
      open = undefined;
    }
  }
  if (open) report(`unclosed code fence on body line ${open.line}`);
}

function checkLanguageTour(tour, pages, manifest, report) {
  const { files, sourceAudit } = tour;
  const inventory = 'content/upstream-coverage.json';
  if (files.length !== sourceAudit.publicSourceFiles || new Set(files.map(file => file.path)).size !== files.length ||
      new Set(files.map(file => file.legacyUrl)).size !== sourceAudit.publicTopics) {
    report(inventory, 'incomplete language tour inventory');
  }
  for (const locale of ['en', 'zh-CN']) {
    const root = (locale === 'en' ? '' : '/zh-CN') + '/docs/tutorials/language-tour';
    const index = pages.get(root);
    const links = new Set(index && collectNodes(index.tree, node => node.type === 'link').map(node => node.url));
    for (const file of files) {
      const slug = decodeURIComponent(new URL(file.legacyUrl).pathname).replaceAll(' ', '-');
      const url = root + slug;
      const page = pages.get(url);
      if (!page || !links.has(url) || !file.siteUrls.includes(url)) {
        report(inventory, `${locale}: missing language tour link for ${file.path} at ${url}`);
        continue;
      }
      const sources = manifest.pages[page.relative]?.externalSources;
      if (!sources?.some(source => source.repository === 'goplus/tutorial' &&
          source.commit === tour.guideSourceCommit && source.path === file.path)) {
        report(page.relative, `missing tutorial source ${file.path}`);
      }
      if (file.legacyRun?.category === 'prose-only') continue;
      const title = path.basename(file.path, '.gop') + '.xgo';
      const blocks = collectNodes(page.tree, node => node.type === 'code' && node.lang === 'xgo' &&
        node.meta?.split(/\s+/).includes(`title="${title}"`));
      if (blocks.length !== 1 || createHash('sha256').update(blocks[0].value.trim()).digest('hex') !== file.codeSha256) {
        report(page.relative, `missing or changed language tour example ${file.path}`);
      }
    }
  }
}

export function checkDocs(root) {
  const docsRoot = path.join(root, 'content/docs');
  const manifest = JSON.parse(fs.readFileSync(path.join(root, 'content/sources.json'), 'utf8'));
  const glossary = JSON.parse(fs.readFileSync(path.join(root, 'content/glossary.json'), 'utf8'));
  const allFiles = listFiles(docsRoot);
  const files = allFiles.filter((file) => /\.mdx?$/.test(file));
  const errors = [];
  const pages = new Map();
  const pageFiles = new Map();
  const report = (file, message) => errors.push(`${file}: ${message}`);
  const shaPattern = /^[a-f0-9]{40}$/;
  if (!/^[\w.-]+\/[\w.-]+$/.test(manifest.sourceRepository ?? '')) report('content/sources.json', 'invalid sourceRepository');
  if (!shaPattern.test(manifest.sourceCommit ?? '')) report('content/sources.json', 'sourceCommit must be a full commit SHA');
  if (!validDate(manifest.sourceCheckedAt)) report('content/sources.json', 'sourceCheckedAt must be an ISO calendar date');
  if (typeof manifest.sourceLicense !== 'string' || !manifest.sourceLicense.trim() || !validSourcePath(manifest.licensePath)) report('content/sources.json', 'missing source license or license path');
  if (!manifest.sourceLicenses || Array.isArray(manifest.sourceLicenses) || typeof manifest.sourceLicenses !== 'object') {
    report('content/sources.json', 'sourceLicenses must be an object');
  } else {
    for (const [revision, license] of Object.entries(manifest.sourceLicenses)) {
      if (!/^[\w.-]+\/[\w.-]+@[a-f0-9]{40}$/.test(revision) ||
        (license !== null && (typeof license.name !== 'string' || !license.name.trim() || !validSourcePath(license.path) ||
          (license['zh-CN'] !== undefined && (typeof license['zh-CN'] !== 'string' || !license['zh-CN'].trim()))))) {
        report('content/sources.json', `invalid source license record for ${revision}`);
      }
    }
  }
  if (!manifest.pages || Array.isArray(manifest.pages) || typeof manifest.pages !== 'object') throw new Error('content/sources.json: pages must be an object');

  for (const file of files) {
    const localPath = path.relative(docsRoot, file).replaceAll(path.sep, '/');
    const relative = path.relative(root, file).replaceAll(path.sep, '/');
    const fail = (message) => report(relative, message);
    const { slug, locale } = pageIdentity(localPath);
    const segments = slug.split('/');
    if (!segments.every((part, index) => {
      const name = index < segments.length - 1 ? part.replace(/^\((.*)\)$/, '$1') : part;
      return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name);
    })) {
      fail('slug must use lowercase words separated by hyphens');
      continue;
    }
    const url = pageUrl(localPath);
    if (pages.has(url)) fail(`duplicate URL ${url}`);
    let page;
    try { page = readPage(file); } catch (error) { fail(error.message); continue; }
    const { frontmatter, body, tree } = page;
    for (const field of ['title', 'description']) if (typeof frontmatter?.[field] !== 'string' || !frontmatter[field].trim()) fail(`missing or invalid ${field}`);
    const headings = collectNodes(tree, (node) => node.type === 'heading');
    const slugger = new GithubSlugger();
    const anchors = new Set();
    let previousDepth = 1;
    for (const heading of headings) {
      if (heading.depth === 1) fail('body h1 duplicates the page title rendered by Fumadocs');
      if (heading.depth > previousDepth + 1) fail(`heading level jumps from h${previousDepth} to h${heading.depth}`);
      previousDepth = heading.depth;
      anchors.add(slugger.slug(nodeText(heading)));
    }
    checkFences(body, fail);
    const prose = collectNodes(tree, (node) => node.type === 'text').map(nodeText).join('\n');
    if (locale === 'en' && /[\u4e00-\u9fff]/u.test(prose)) fail('Chinese prose detected in the English edition');
    for (const term of glossary.terms ?? []) {
      for (const forbidden of term.forbidden ?? []) {
        const escaped = forbidden.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'u').test(prose)) fail(`use ${term.canonical} instead of ${forbidden}`);
      }
    }
    const metadata = manifest.pages[relative];
    if (!metadata) fail('missing source metadata');
    else {
      if (!validSourcePath(metadata.sourcePath)) fail('invalid sourcePath');
      if (metadata.sourceRepository !== undefined && !/^[\w.-]+\/[\w.-]+$/.test(metadata.sourceRepository)) fail('invalid sourceRepository');
      const sourceRepository = metadata.sourceRepository ?? manifest.sourceRepository;
      const sources = [{ repository: sourceRepository, commit: metadata.sourceCommit ?? manifest.sourceCommit }];
      if (metadata.externalSources !== undefined) {
        if (!Array.isArray(metadata.externalSources) ||
          !metadata.externalSources.every((file) => file && /^[\w.-]+\/[\w.-]+$/.test(file.repository) &&
            shaPattern.test(file.commit) && validSourcePath(file.path))) fail('invalid externalSources');
        else sources.push(...metadata.externalSources);
      }
      for (const revision of new Set(sources.map(({ repository, commit }) => `${repository}@${commit}`))) {
        if (!Object.hasOwn(manifest.sourceLicenses ?? {}, revision)) fail(`missing source license record for ${revision}`);
      }
      if (metadata.workflowRuns !== undefined && (!Array.isArray(metadata.workflowRuns) ||
        !metadata.workflowRuns.every((url) => typeof url === 'string' &&
          /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/actions\/runs\/\d+(?:\/job\/\d+)?$/.test(url)))) fail('invalid workflowRuns');
      if (metadata.additionalSourcePaths && (!Array.isArray(metadata.additionalSourcePaths) || !metadata.additionalSourcePaths.every(validSourcePath))) fail('invalid additionalSourcePaths');
      if (!['tutorial', 'reference', 'guide', 'example', 'blog'].includes(metadata.contentType)) fail('invalid contentType');
      if (!['upstream-synced', 'editorial', 'original'].includes(metadata.sourceStatus)) fail('invalid sourceStatus');
      if (!['draft', 'technical-review', 'english-review', 'published'].includes(metadata.reviewStatus)) fail('invalid reviewStatus');
      if (typeof metadata.applicableVersion !== 'string' || !metadata.applicableVersion.trim()) fail('missing applicableVersion');
      if (metadata.sourceCommit && !shaPattern.test(metadata.sourceCommit)) fail('invalid sourceCommit override');
      if (metadata.sourceCheckedAt && !validDate(metadata.sourceCheckedAt)) fail('invalid sourceCheckedAt override');
      if (metadata.locale !== undefined && metadata.locale !== locale) fail('source locale does not match the page locale');
      if (locale !== 'en') {
        const directoryOriginal = `content/docs/en/${slug}.mdx`;
        const legacyOriginal = `content/docs/${slug}.mdx`;
        const original = manifest.pages[directoryOriginal] ? directoryOriginal : legacyOriginal;
        if (metadata.translationOf !== original || !manifest.pages[original]) fail('translationOf must reference the corresponding English page');
        if (!['pending', 'reviewed'].includes(metadata.translationReviewStatus)) fail('invalid translationReviewStatus');
      }
      if (metadata.candidateSourceCommit !== undefined && !shaPattern.test(metadata.candidateSourceCommit)) fail('invalid candidateSourceCommit');
      const sourcePaths = [metadata.sourcePath, ...(Array.isArray(metadata.additionalSourcePaths) ? metadata.additionalSourcePaths : [])];
      if (metadata.candidateChangedSources !== undefined && (!Array.isArray(metadata.candidateChangedSources) || !metadata.candidateChangedSources.every((source) => validSourcePath(source) && [...sourcePaths, manifest.licensePath].includes(source)))) fail('invalid candidateChangedSources');
      if (metadata.upstreamSnippets !== undefined) {
        if (!Array.isArray(metadata.upstreamSnippets)) fail('upstreamSnippets must be an array');
        else {
          const snippetIds = new Set();
          for (const mapping of metadata.upstreamSnippets) {
            if (!mapping || typeof mapping !== 'object' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(mapping.id ?? '') || snippetIds.has(mapping.id)) { fail('invalid or duplicate upstream snippet id'); continue; }
            snippetIds.add(mapping.id);
            if (!sourcePaths.includes(mapping.sourcePath)) fail(`upstream snippet ${mapping.id} must use a mapped sourcePath`);
            if (typeof mapping.heading !== 'string' || !mapping.heading.trim() || !Number.isInteger(mapping.codeBlockIndex) || mapping.codeBlockIndex < 0) fail(`invalid upstream snippet selector ${mapping.id}`);
            const start = `{/* upstream-snippet:${mapping.id}:start */}`;
            const end = `{/* upstream-snippet:${mapping.id}:end */}`;
            if (body.split(start).length !== 2 || body.split(end).length !== 2 || body.indexOf(start) >= body.indexOf(end)) fail(`invalid upstream snippet markers ${mapping.id}`);
            else {
              const snippetBody = body.slice(body.indexOf(start) + start.length, body.indexOf(end));
              if (collectNodes(processor.parse(snippetBody), (node) => node.type === 'code').length !== 1) fail(`upstream snippet ${mapping.id} must contain one code block`);
            }
          }
        }
      }
    }
    pages.set(url, { ...page, relative, file, anchors });
    pageFiles.set(localPath, url);
  }

  for (const relative of Object.keys(manifest.pages)) {
    if (!files.some((file) => path.relative(root, file).replaceAll(path.sep, '/') === relative)) report(relative, 'source metadata points to a missing page');
  }

  const coverageFile = path.join(root, 'content/upstream-coverage.json');
  const { caseAudit, projects } = fs.existsSync(coverageFile) ? JSON.parse(fs.readFileSync(coverageFile, 'utf8')) : {};
  const tour = projects?.['goplus/tutorial'];
  if (tour) checkLanguageTour(tour, pages, manifest, report);
  else if (pages.has('/docs/tutorials/language-tour')) report('content/upstream-coverage.json', 'missing language tour inventory');

  for (const entry of caseAudit?.cases ?? []) {
    for (const locale of ['en', 'zh-CN']) {
      const href = entry.urls?.[locale] ?? '';
      const [pathname, anchor] = href.split('#');
      const target = pages.get(pathname);
      const prefix = locale === 'en' ? '/docs' : '/zh-CN/docs';
      if (!target || (pathname !== prefix && !pathname.startsWith(prefix + '/')) || (anchor && !target.anchors.has(decodeURIComponent(anchor)))) {
        report('content/upstream-coverage.json', `${entry.repository}/${entry.path}: invalid ${locale} example link ${href}`);
      }
    }
  }

  for (const [url, page] of pages) {
    const links = collectNodes(page.tree, (node) => node.type === 'link' || node.type === 'image').map((node) => node.url);
    const definitions = new Map(collectNodes(page.tree, (node) => node.type === 'definition').map((node) => [node.identifier, node.url]));
    for (const reference of collectNodes(page.tree, (node) => ['linkReference', 'imageReference'].includes(node.type))) {
      const target = definitions.get(reference.identifier);
      if (target) links.push(target);
      else report(page.relative, `unresolved link reference ${reference.identifier}`);
    }
    for (const node of collectNodes(page.tree, (node) => node.type === 'mdxJsxFlowElement' || node.type === 'mdxJsxTextElement')) {
      for (const attribute of node.attributes ?? []) if (['href', 'src'].includes(attribute.name) && typeof attribute.value === 'string') links.push(attribute.value);
    }
    for (const href of links) {
      if (/^(?:\/zh-CN)?\/docs\/llgo(?:\/|$)/.test(url) &&
        /^https?:\/\/github\.com\/[^/]+\/[^/]+\/(?:blob|tree)\//i.test(href)) {
        report(page.relative, `put this repository source in the page's source record: ${href}`);
      }
      if (!href || href.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(href)) continue;
      const destination = new URL(href, `https://docs.invalid${url}`);
      let targetPath = destination.pathname.replace(/\/$/, '') || '/';
      if (/\.mdx?$/.test(targetPath) || href.startsWith('.')) {
        const targetFile = path.posix.normalize(path.posix.join(path.posix.dirname(path.relative(docsRoot, page.file).replaceAll(path.sep, '/')), href.split(/[?#]/)[0]));
        targetPath = pageFiles.get(targetFile) ?? targetPath;
      }
      if (href.startsWith('#')) targetPath = url;
      if (/^(?:\/zh-CN)?\/(?:docs|blog)(?:\/|$)/.test(targetPath)) {
        const target = pages.get(targetPath);
        if (!target) report(page.relative, `internal link points to missing page ${href}`);
        else if (destination.hash && !target.anchors.has(decodeURIComponent(destination.hash.slice(1)))) report(page.relative, `internal link points to missing heading ${href}`);
      } else if (targetPath !== '/' && !changelogPathPattern.test(targetPath)) {
        const asset = path.join(root, 'public', targetPath);
        if (!fs.existsSync(asset)) report(page.relative, `internal link or asset is missing ${href}`);
      }
    }
  }

  for (const file of allFiles.filter((file) => /^meta(?:\.(?:en|zh-CN))?\.json$/.test(path.basename(file)))) {
    const relative = path.relative(root, file).replaceAll(path.sep, '/');
    const { locale } = pageIdentity(file);
    let meta;
    try { meta = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { report(relative, 'invalid JSON'); continue; }
    if (typeof meta.title !== 'string' || !meta.title.trim()) report(relative, 'missing navigation title');
    if (!Array.isArray(meta.pages)) { report(relative, 'pages must be an array'); continue; }
    for (const entry of meta.pages) {
      if (typeof entry !== 'string') { report(relative, 'navigation entries must be strings'); continue; }
      if (entry === '...' || entry.startsWith('---') || entry.startsWith('[')) continue;
      const target = path.resolve(path.dirname(file), entry.replace(/^!/, '').replace(/\/\*$/, ''));
      const directoryLocale = path.relative(docsRoot, file).split(path.sep)[0];
      const isDirectoryLocale = directoryLocale === 'en' || directoryLocale === 'zh-CN';
      const suffix = locale === 'en' ? '' : `.${locale}`;
      const candidates = isDirectoryLocale
        ? [target, `${target}.mdx`, `${target}.md`]
        : [target, `${target}${suffix}.mdx`, `${target}${suffix}.md`];
      if (!target.startsWith(docsRoot + path.sep) && target !== docsRoot) report(relative, `navigation escapes content directory ${entry}`);
      else if (!candidates.some((candidate) => fs.existsSync(candidate))) report(relative, `navigation target is missing ${entry}`);
    }
  }
  return { errors, count: files.length };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const { errors, count } = checkDocs(path.resolve(process.argv[2] ?? process.cwd()));
    if (errors.length) { console.error(errors.map((error) => `- ${error}`).join('\n')); process.exitCode = 1; }
    else console.log(`Checked ${count} documentation pages, source records, links, and navigation.`);
  } catch (error) { console.error(error.message); process.exitCode = 1; }
}
