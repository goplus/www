# Working on the XGo website and playground

## Documentation site

Run website commands in `goplus.org/`. Use Node.js 26.x and install the locked dependencies with `npm ci`. Start the site with `npm run dev` and open <http://localhost:3000/docs>.

Edit tutorials and reference pages in `goplus.org/content/docs/`. The Next.js App Router lives in `goplus.org/app/`. Check `goplus.org/next.config.mjs` for URL rewrites and `goplus.org/proxy.ts` for content negotiation. Follow the [site instructions](../goplus.org/AGENTS.md) for navigation, source records, example verification, and checks for each kind of change.

Run `npm run check:docs` after editing pages or their source records, `npm run test:site` for site behavior, and `npm run build` for routing or build configuration changes.

Every documentation and blog page must have a matching record in `goplus.org/content/sources.json`. Keep the source repository, full commit SHA, source paths, related-project links, review status, and translation metadata with the page. The site renders these records in the page source section and includes them in Markdown exports.

Run `npm run test:sync` after changing the upstream synchronization scripts. Review `goplus.org/upstream-sync/report.md` and `changes.json` before accepting an upstream candidate. External-project pages keep their own source repository and revision.

Use [package.json](../goplus.org/package.json) for npm scripts and [the website CI workflow](workflows/ci.yml) for the checks that run on GitHub. The [site README](../goplus.org/README.md#production-deployment) lists the team's production deployment settings.

## Go playground

The playground service and its sandbox live in `playground/`. Run Go commands from the repository root. See the [playground checks](../README.md#go-playground) for the test command and known failures on the migration baseline.
