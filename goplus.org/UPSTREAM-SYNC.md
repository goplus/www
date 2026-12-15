# Update the website from upstream sources

Run these steps in `goplus.org/` on a clean branch based on the current
`goplus/www` default branch. Follow the [local setup](README.md#run-locally)
first. Upstream maintainers own the implementation, tests, and release notes.
Website maintainers own the source records, both editions, and example output.

## Check XGo for changes

Run `node scripts/sync-upstream.mjs` to preview changes without writing files.
It compares the tracked files on `goplus/xgo` at the [configured ref](scripts/upstream-manifest.json)
against [the saved hashes](upstream-sync/manifest.json). If files changed,
run `node scripts/sync-upstream.mjs --write` and check the reported commit.
A run with `written: false` leaves the previous report in place. Use the
report only after a run with `written: true`.

Read [the summary](upstream-sync/report.md), then inspect every entry in
[the change index](upstream-sync/changes.json) and its patch under
`upstream-sync/changes/`. Use `affectedPages` to find both editions.

- A `modified` file sets `candidateSourceCommit` and `candidateChangedSources` on affected pages. The script updates only explicitly mapped snippets in the text.
- A `newly-tracked` file has no previous hash. Review it manually, including any pages missing from the index.
- If a file disappears, a hash fails verification, or history diverges, investigate the upstream change before replacing the baseline.

Use `node scripts/sync-upstream.mjs --initialize --write` only to establish
the baseline at the top-level `sourceCommit` in [content/sources.json](content/sources.json).
It requires a single verified XGo revision, a matching or absent baseline, and
no pending candidates. It records no changes. Routine updates follow `main`.

## Find pages affected by other repositories

The script checks configured files and XGo pages' primary and additional
source paths. It skips paths listed only in `externalSources`. A lone
`README.md` with no explicit repository and only non-XGo external sources
also falls outside automatic page tracking. On each relevant release or
upstream fix, check LLGo, SPX, XBuilder, and other sources manually. For example, list SPX releases with
`gh release list --repo goplus/spx`.
Choose the version the page targets and resolve its tag to a full commit SHA.
In an upstream checkout, set `old` to the recorded revision and `new` to the
target. Run `git diff --name-status --find-renames "$old" "$new"` for each
recorded revision.

Look up both paths of a rename. Omit the path argument to list all recorded
files for a repository, or omit both arguments to inventory all sources.

```sh
node - goplus/spx sprite_transform.go <<'NODE'
const site = require('./content/sources.json');
const [, , repo, file] = process.argv;
for (const [page, record] of Object.entries(site.pages)) {
	const primary = [record.sourcePath, ...(record.additionalSourcePaths ?? [])].map(path => ({
		repository: record.sourceRepository ?? site.sourceRepository,
		commit: record.sourceCommit ?? site.sourceCommit,
		path,
	}));
	for (const { repository, commit, path } of [...primary, ...(record.externalSources ?? [])]) {
		if ((!repo || repository === repo) && (!file || path === file)) {
			console.log(repository, commit, path, page);
		}
	}
}
NODE
```

This query finds both editions of `xbuilder/code-kiko/movement-and-loops.mdx`.
Builder owns the lesson in `tutorial/codeKiko/chapter1.md`. SPX owns the movement
code. Verify the lesson with the SPX version it uses. If only SPX changes,
update the reviewed SPX entries in `externalSources` and keep the Builder pin.
For new files without mappings, search the docs for the affected command or API.

## Verify and edit both editions

1. Check each claim against the target implementation, regression test, or generated output. Use the project's pinned tools. Record the revision, command, and result.
2. Update the English and Chinese pages, examples, and expected output together. Preserve `upstream-snippet` markers and `translationOf`. For editorial corrections, retain the original mapping, add supporting sources, and set `sourceStatus` to `editorial`.
3. For external changes, update the affected `externalSources` entries and any matching primary `sourceCommit` in both editions. Keep the pages in technical review and list the old and new revisions in the draft. Check license evidence for each new `sourceLicenses["owner/repo@SHA"]` entry. Use `null` only if the repository declares no license.
4. Run `npm run check:docs` and `npm run build`. Pass the changed MDX paths to `node scripts/check-examples.mjs --review-files` to locate excerpts outside the runner. Check those excerpts, shell commands, and `verify` instructions separately.

Run `node scripts/check-examples.mjs --revisions` to list the XGo revisions
used by runnable examples, including candidates. For each SHA, export `XGOROOT`
with the absolute path to a clean checkout of that revision. Use the Go version in its `cmd/go.mod`
and repeat the [CI example check](../.github/workflows/ci.yml).

```sh
export XGO_SOURCE_COMMIT="$(git -C "$XGOROOT" rev-parse HEAD)"
export XGO_BIN="$(mktemp -d)/xgo"
(cd "$XGOROOT/cmd" && go build -o "$XGO_BIN" ./xgo) && npm run check:examples
```

## Open a draft and complete human review

Inspect `git status --short` and the diff. Get authorization before publishing.
Include the source comparison, affected pages, checks, and open questions in the draft.

### Manual edits or required sign-off

Commit the reviewed file list on a feature branch, including both editions and
any generated changes. Follow the applicable Developer Certificate of Origin
sign-off process. Push to your fork, set `fork_owner` to the fork owner's
GitHub login and run the following command.

```sh
gh pr create --draft --repo goplus/www --base master --head "$fork_owner:$(git branch --show-current)"
```

### Generated XGo candidate only

Use this option only if the generated files are the entire change and no
sign-off is required. The script copies `upstream-sync/` and the paths in
`candidateFiles`. It omits other edited pages.

Set `GITHUB_REPOSITORY` to `goplus/www`, `SYNC_BASE_BRANCH` to `master`, and
`SYNC_FORK_REPOSITORY` to the direct fork's `owner/repo`. Supply
`SYNC_FORK_TOKEN` and `GH_TOKEN` as GitHub App installation secrets for the
fork and upstream, respectively. With `HEAD` still at the website base, run
`node scripts/sync-upstream-pr.mjs` to commit, push to the fork, and open a
draft using the report. `npm run test:sync` only runs tests.

### Human approval

Have a technical reviewer verify behavior and cross-repository compatibility.
Request English editorial review and check the Chinese translation against the approved text.
For each approved XGo candidate, copy `candidateSourceCommit` to the page's
`sourceCommit` and remove both candidate fields. Update `sourceCheckedAt` on
reviewed pages. Keep unverified changes in technical review. Rerun the checks
and have a maintainer merge manually.
