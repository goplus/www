import { randomUUID } from 'node:crypto';
import { rename, writeFile } from 'node:fs/promises';
import { ecosystemRepositories, getStableReleasePages } from '../lib/ecosystem-changelog.ts';

const snapshot = {};
for (const repository of ecosystemRepositories) {
  const entries = [];
  for await (const page of getStableReleasePages(repository)) {
    for (const { id, title, date, url, content, versions } of page) {
      entries.push({ id, title, date, url, content, versions });
    }
  }
  snapshot[`${repository.owner}/${repository.repo}`] = entries;
}

const destination = new URL('../content/release-snapshot.json', import.meta.url);
const temporary = new URL(`./.release-snapshot-${randomUUID()}.tmp`, destination);
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n');
await rename(temporary, destination);
