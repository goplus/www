import assert from 'node:assert/strict';
import { test } from 'node:test';

const origin = process.argv[2];
const pages = ['/docs/getting-started/hello-world', '/blog/goodbye-printf', '/changelog'];

for (const prefix of ['', '/en', '/zh-CN']) {
  for (const page of pages) {
    const path = prefix + page;
    test(`HTML, negotiated Markdown, and explicit Markdown at ${path}`, async () => {
      for (const [url, accept, type] of [
        [path, 'text/html', 'text/html'],
        [path, 'text/markdown', 'text/markdown'],
        [path + '.md', 'text/html', 'text/markdown'],
      ]) {
        const response = await fetch(new URL(url, origin), {
          headers: { Accept: accept },
          redirect: 'manual',
          signal: AbortSignal.timeout(30_000),
        });
        assert.equal(response.status, 200, url);
        assert.equal(response.headers.get('content-type')?.split(';')[0], type, url);
        const vary = response.headers.get('vary')?.toLowerCase().split(',').map((field) => field.trim()) ?? [];
        assert.ok(vary.includes('accept'), `${url} (${accept}) returned Vary: ${vary.join(', ')}`);
        if (type === 'text/html') {
          for (const field of ['rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch']) {
            assert.ok(vary.includes(field), `${url} lost Vary: ${field}`);
          }
        }
        const body = await response.text();
        assert.match(body, type === 'text/html' ? /<!doctype html>/i : /^# /, url);
      }
    });
  }
}
