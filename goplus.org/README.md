# XGo Documentation

[![License: Apache 2.0](https://img.shields.io/badge/license-Apache%202.0-blue.svg)](LICENSE)

This directory contains the tutorials, language reference, and website for
[XGo](https://github.com/goplus/xgo), a Go-compatible programming language.
Read the [English documentation](https://xgo.dev/docs) or the [Simplified Chinese documentation](https://xgo.dev/zh-CN/docs).

## Read the docs

- **New to XGo?** [Install XGo](content/docs/en/%28xgo%29/getting-started/installation.mdx) and [run your first program](content/docs/en/%28xgo%29/getting-started/hello-world.mdx).
- **Looking up syntax?** Browse the [language reference](content/docs/en/%28xgo%29/reference/language.mdx) or look up [strings, slices, maps, and structs](content/docs/en/%28xgo%29/reference/types.mdx).
- **Coming from Go?** [Build a project with Go and XGo](content/docs/en/%28xgo%29/interoperability/go.mdx).
- **Learning by doing?** Follow the [language tour and learning path](content/docs/en/%28xgo%29/tutorials/language-tour/index.mdx) or explore [engineering](content/docs/en/%28xgo%29/applications/engineering.mdx), [STEM education](content/docs/en/%28xgo%29/applications/stem-education.mdx), and [data science](content/docs/en/%28xgo%29/applications/data-science.mdx).

## Run locally

Install Git and Node.js 26.x. Node.js includes npm.
Clone the website repository and enter the site directory.

```sh
git clone https://github.com/goplus/www.git
cd www/goplus.org
```

If you use nvm, run `nvm install 26` and `nvm use 26`.
Install the dependencies and start the development server.

```sh
npm ci
npm run dev
```

Open the [documentation](http://localhost:3000/docs). Edit an MDX file in
[content/docs](content/docs) to see your changes in the browser.

The global changelog at `/changelog` opens the XGo release history. Select a
project to read its stable GitHub Releases and expand a version for the notes.
The directory pins five projects and ranks the rest by stable releases since January 1 UTC in the bundled snapshot. Ties favor the most recent release.
Agents can discover the directory from /llms.txt and read full notes at /changelog.md or request the HTML URL with an Accept: text/markdown header. Both forms support the project query and numbered pages.
The server shares each project's results across languages and pages. The first
visit to that project after one hour refreshes its history. Readers wait up to
two seconds for the refresh, then see cached releases and any pages already
fetched. Concurrent readers share the same refresh. After a failed refresh,
the next visit can retry once a minute has passed.
The server can use a `GITHUB_TOKEN` for authenticated requests. If GitHub is
unavailable on startup, readers can still browse the bundled release history.
Run `node scripts/update-release-snapshot.mjs` to refresh that history from GitHub.

To preview a production build, stop the development server with Ctrl+C and run
the following commands from the same directory.

```sh
npm run build
npm start
```

## Production deployment

For production, connect the team's Vercel project to `goplus/www` through the Git integration. Use these project settings.

| Setting | Value |
| --- | --- |
| Production branch | `master` |
| Root directory | `goplus.org` |
| Framework preset | Next.js |
| Node.js version | `26.x` |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Production domain | `xgo.dev` |

Production builds use `https://xgo.dev` for canonical URLs, social previews, and the sitemap.
Vercel appends `Accept` to the final `Vary` header for documentation, blog and changelog URLs. The local Next.js server uses the same route pattern. To verify a running build, run `node tests/production-http.mjs http://localhost:3000`. The route rule lives in [vercel.json](vercel.json).

### Retire the standalone Tutorial site

The bilingual language tour at `/docs/tutorials/language-tour` and
`/zh-CN/docs/tutorials/language-tour` replaces the standalone Tutorial.
Before retiring the old widget loader, verify the new pages on the preview
and coordinate the domain cutover with the Tutorial host. Redirect the old
home page to the language tour and individual lessons to their matching
`siteUrls` under `projects["goplus/tutorial"].files` in
[the migration inventory](content/upstream-coverage.json). Use the tour for
ambiguous matches. The new site serves no header, footer, or code widgets.
The old `/download` link redirects permanently to `/docs/getting-started/installation`.

## Architecture

The site is a TypeScript application built with Next.js and Fumadocs. Authors
write pages in MDX (Markdown with React components) and set their order with
`meta.json` files. Fumadocs loads the pages into one collection. The Next.js
App Router uses that collection to render the site, serve full-text search,
and export the same pages as Markdown. Each documentation page and blog article
uses [the source records](content/sources.json) to link to its upstream files at
the reviewed Git revision. When adding a source revision, record its license name and evidence path in `sourceLicenses` under `owner/repo@<full commit SHA>`. Use `null` if the project declares no repository-wide license. The page and its Markdown export show the same attribution.
The edit and source-view links open the article's MDX
file in `goplus/www`. See [package.json](package.json) for dependency requirements and [package-lock.json](package-lock.json) for installed versions.

```text
goplus.org/
├── content/
│   ├── docs/                  # MDX tutorials, reference pages, and navigation
│   ├── glossary.json          # Documentation terminology
│   └── sources.json           # Upstream files and revisions for each page
├── app/                       # Next.js routes
│   ├── [lang]/(home)/         # Localized landing pages
│   ├── [lang]/docs/           # Documentation pages and layout
│   ├── api/search/            # Full-text search
│   └── llms.mdx/              # Per-page Markdown exports
├── components/mdx.tsx         # Components available in MDX
├── lib/source.ts              # Shared Fumadocs content collection
├── proxy.ts                   # HTML and Markdown content negotiation
├── scripts/                   # Content checks, examples, and upstream sync
├── tests/                     # Site tests and coverage reporting
└── upstream-sync/             # Upstream baseline and change reports
```

## Check a change

| Command | What it checks |
| --- | --- |
| `npm run check:docs` | Page structure, navigation, links, terminology, and source records. |
| `npm run check:examples` | Runs the tutorial programs with XGo and compares their output with the docs. Set `XGO_SOURCE_COMMIT` to the full source SHA, `XGOROOT` to the matching XGo checkout, and `XGO_BIN` to the built executable. |
| `npm run lint` and `npm run types:check` | ESLint rules and TypeScript types. |
| `npm run test:coverage` | Site and maintenance script tests. Writes the combined report to `coverage/lcov.info`. |
| `npm run test:sync` | Runs the upstream synchronization tests. It does not fetch upstream content or create a pull request. |

See the [site instructions](AGENTS.md) for checks specific to your change.

For the multi-repository source review workflow, see [the upstream synchronization guide](UPSTREAM-SYNC.md).

The [website CI workflow](../.github/workflows/ci.yml) checks website changes on pull requests targeting `master`, including contributions from forks, and on pushes to `master`. You can also run it manually. It validates the site, runs the examples, and saves the LCOV report as the `website-coverage` artifact. Pushes to `goplus/www:master` also upload coverage to Codecov when `CODECOV_TOKEN` is available.

## License

This repository is licensed under the [Apache License 2.0](LICENSE).
